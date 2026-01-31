import { db, auth } from "./firebase.js";
import {
  collection, addDoc, getDocs, query, where, doc,
  updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { createSmartSelect } from "./ui.js";

/* ================= عناصر عامة ================= */
const sidebar = document.getElementById("sidebar");
const menuBtn = document.getElementById("menuBtn");
menuBtn.onclick = () => sidebar.classList.toggle("open");

const logoutBtn = document.getElementById("logoutBtn");
logoutBtn.onclick = () => signOut(auth).then(() => location.href = "login.html");

const navButtons = document.querySelectorAll(".nav button");
const sections = {
  attendance: document.getElementById("attendanceSection"),
  students: document.getElementById("studentsSection"),
  classes: document.getElementById("classesSection"),
  levels: document.getElementById("levelsSection")
};
const pageTitle = document.getElementById("pageTitle");

/* ================= نظام التنقل ================= */
navButtons.forEach(btn => {
  btn.onclick = () => {
    navButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    const section = btn.dataset.section;
    Object.values(sections).forEach(s => s.classList.add("hidden"));
    sections[section].classList.remove("hidden");

    const titles = {
      attendance: "لوحة المعلم — الحضور",
      students: "لوحة المعلم — التلاميذ",
      classes: "لوحة المعلم — الأقسام",
      levels: "لوحة المعلم — السنوات"
    };
    pageTitle.textContent = titles[section];

    sidebar.classList.remove("open");
  };
});

/* ================= الحضور ================= */
const studentsGrid = document.getElementById("studentsGrid");
const dateSelectTeacher = document.getElementById("dateSelectTeacher");
dateSelectTeacher.valueAsDate = new Date();
const autoSortBtn = document.getElementById("autoSortBtn");
const classWrapAttendance = document.getElementById("classSelectTeacher");

let classSelectAttendance;

async function initAttendance() {
  const snap = await getDocs(collection(db, "classes"));
  const items = [];
  snap.forEach(d => items.push({ value: d.id, label: d.data().name, icon: "🏷" }));

  classSelectAttendance = createSmartSelect({
    element: classWrapAttendance,
    placeholder: "🏷 اختر القسم",
    items,
    onChange: loadAttendanceStudents
  });
}

async function loadAttendanceStudents(cls) {
  studentsGrid.innerHTML = "";
  if (!cls) return;

  const date = dateSelectTeacher.value;

  const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", cls.value)));
  const attendanceSnap = await getDocs(query(
    collection(db, "attendance"),
    where("classId", "==", cls.value),
    where("date", "==", date)
  ));

  const attendance = {};
  const attendanceDocId = {};
  attendanceSnap.forEach(d => {
    attendance[d.data().studentId] = d.data().present;
    attendanceDocId[d.data().studentId] = d.id;
  });

  const students = [];
  studentsSnap.forEach(d => students.push({ id: d.id, ...d.data() }));
  students.sort((a,b) => a.seat - b.seat);

  students.forEach(s => {
    const present = attendance[s.id] ?? true;
    const card = document.createElement("div");
    card.className = `student ${present ? "present" : "absent"}`;
    card.draggable = true;
    card.dataset.id = s.id;

    card.innerHTML = `
      <div class="actions">
        <button title="تغيير الحالة">📝</button>
        <button title="حذف">🗑</button>
      </div>
      ${s.name}
      <small>مقعد ${s.seat}</small>
      <span class="badge">${present ? "حاضر" : "غائب"}</span>
    `;

    /* تغيير الحضور */
    card.querySelector("button").onclick = async () => {
      const newStatus = !present;
      if (attendanceDocId[s.id]) {
        await updateDoc(doc(db, "attendance", attendanceDocId[s.id]), { present: newStatus });
      } else {
        await addDoc(collection(db, "attendance"), {
          studentId: s.id,
          classId: cls.value,
          date,
          present: newStatus
        });
      }
      loadAttendanceStudents(cls);
    };

    /* حذف التلميذ */
    card.querySelectorAll("button")[1].onclick = async () => {
      if (!confirm("هل تريد حذف هذا التلميذ؟")) return;
      await deleteDoc(doc(db, "students", s.id));
      loadAttendanceStudents(cls);
    };

    /* Drag & Drop المقاعد */
    card.addEventListener("dragstart", e => {
      e.dataTransfer.setData("id", s.id);
    });

    card.addEventListener("dragover", e => e.preventDefault());

    card.addEventListener("drop", async e => {
      e.preventDefault();
      const from = e.dataTransfer.getData("id");
      const to = s.id;
      if (from === to) return;
      await swapSeats(from, to);
      loadAttendanceStudents(cls);
    });

    studentsGrid.appendChild(card);
  });
}

/* ================= تبديل المقاعد ================= */
async function swapSeats(id1, id2) {
  const snap = await getDocs(query(collection(db, "students"), where("__name__", "in", [id1, id2])));
  const docs = [];
  snap.forEach(d => docs.push({ id: d.id, ...d.data() }));
  if (docs.length !== 2) return;

  const a = docs[0];
  const b = docs[1];

  await updateDoc(doc(db, "students", a.id), { seat: b.seat });
  await updateDoc(doc(db, "students", b.id), { seat: a.seat });
}

/* ================= ترتيب تلقائي ================= */
autoSortBtn.onclick = async () => {
  if (!classSelectAttendance?.getValue()) return alert("اختر قسماً أولاً");

  const snap = await getDocs(query(collection(db, "students"), where("classId", "==", classSelectAttendance.getValue())));
  const students = [];
  snap.forEach(d => students.push({ id: d.id, ...d.data() }));

  students.sort((a,b) => a.name.localeCompare(b.name, "ar"));

  let seat = 1;
  for (const s of students) {
    await updateDoc(doc(db, "students", s.id), { seat });
    seat++;
  }

  loadAttendanceStudents({ value: classSelectAttendance.getValue() });
};

/* ================= إدارة التلاميذ ================= */
const classWrapStudents = document.getElementById("classSelectStudents");
const studentsListGrid = document.getElementById("studentsListGrid");
const addStudentBtnUI = document.getElementById("addStudentBtnUI");

let classSelectStudents;

async function initStudentsManager() {
  const snap = await getDocs(collection(db, "classes"));
  const items = [];
  snap.forEach(d => items.push({ value: d.id, label: d.data().name, icon: "🏷" }));

  classSelectStudents = createSmartSelect({
    element: classWrapStudents,
    placeholder: "🏷 اختر القسم",
    items,
    onChange: loadStudentsManager
  });
}

async function loadStudentsManager(cls) {
  studentsListGrid.innerHTML = "";
  if (!cls) return;

  const snap = await getDocs(query(collection(db, "students"), where("classId", "==", cls.value)));
  const students = [];
  snap.forEach(d => students.push({ id: d.id, ...d.data() }));
  students.sort((a,b) => a.seat - b.seat);

  students.forEach(s => {
    const card = document.createElement("div");
    card.className = "student";
    card.innerHTML = `
      <div class="actions">
        <button title="حذف">🗑</button>
      </div>
      ${s.name}
      <small>مقعد ${s.seat}</small>
      <span class="badge">تلميذ</span>
    `;

    card.querySelector("button").onclick = async () => {
      if (!confirm("هل تريد حذف هذا التلميذ؟")) return;
      await deleteDoc(doc(db, "students", s.id));
      loadStudentsManager(cls);
    };

    studentsListGrid.appendChild(card);
  });
}

addStudentBtnUI.onclick = async () => {
  const name = prompt("اسم التلميذ:");
  if (!name) return;
  const seat = Number(prompt("رقم المقعد:"));
  if (!seat) return;
  const classId = classSelectStudents?.getValue();
  if (!classId) return alert("اختر قسماً أولاً");

  await addDoc(collection(db, "students"), {
    name,
    seat,
    classId,
    present: true
  });

  loadStudentsManager({ value: classId });
};

/* ================= إدارة الأقسام ================= */
const classesGrid = document.getElementById("classesGrid");
const addClassBtnUI = document.getElementById("addClassBtnUI");

async function loadClassesManager() {
  classesGrid.innerHTML = "";
  const snap = await getDocs(collection(db, "classes"));
  snap.forEach(d => {
    const c = d.data();
    const card = document.createElement("div");
    card.className = "student";
    card.innerHTML = `
      <div class="actions">
        <button title="حذف">🗑</button>
      </div>
      ${c.name}
      <small>قسم</small>
      <span class="badge">🏷</span>
    `;

    card.querySelector("button").onclick = async () => {
      if (!confirm("هل تريد حذف هذا القسم؟ سيتم حذف كل التلاميذ داخله.")) return;
      await deleteDoc(doc(db, "classes", d.id));

      const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", d.id)));
      for (const s of studentsSnap.docs) {
        await deleteDoc(doc(db, "students", s.id));
      }

      loadClassesManager();
    };

    classesGrid.appendChild(card);
  });
}

addClassBtnUI.onclick = async () => {
  const name = prompt("اسم القسم:");
  if (!name) return;

  const levelsSnap = await getDocs(collection(db, "levels"));
  const levels = [];
  levelsSnap.forEach(d => levels.push({ id: d.id, name: d.data().name }));
  const levelNames = levels.map(l => l.name).join("\n");
  const levelName = prompt(`اختر السنة بكتابتها كما هي:\n${levelNames}`);
  const level = levels.find(l => l.name === levelName);
  if (!level) return alert("سنة غير صحيحة");

  await addDoc(collection(db, "classes"), {
    name,
    levelId: level.id
  });

  loadClassesManager();
  initAttendance();
  initStudentsManager();
};

/* ================= إدارة السنوات ================= */
const levelsGrid = document.getElementById("levelsGrid");
const addLevelBtnUI = document.getElementById("addLevelBtnUI");

async function loadLevelsManager() {
  levelsGrid.innerHTML = "";
  const snap = await getDocs(collection(db, "levels"));
  snap.forEach(d => {
    const l = d.data();
    const card = document.createElement("div");
    card.className = "student";
    card.innerHTML = `
      <div class="actions">
        <button title="حذف">🗑</button>
      </div>
      ${l.name}
      <small>سنة دراسية</small>
      <span class="badge">📚</span>
    `;

    card.querySelector("button").onclick = async () => {
      if (!confirm("هل تريد حذف هذه السنة وكل أقسامها وتلاميذها؟")) return;
      await deleteDoc(doc(db, "levels", d.id));

      const classesSnap = await getDocs(query(collection(db, "classes"), where("levelId", "==", d.id)));
      for (const c of classesSnap.docs) {
        const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", c.id)));
        for (const s of studentsSnap.docs) {
          await deleteDoc(doc(db, "students", s.id));
        }
        await deleteDoc(doc(db, "classes", c.id));
      }

      loadLevelsManager();
      loadClassesManager();
      initAttendance();
      initStudentsManager();
    };

    levelsGrid.appendChild(card);
  });
}

addLevelBtnUI.onclick = async () => {
  const name = prompt("اسم السنة الدراسية:");
  if (!name) return;

  await addDoc(collection(db, "levels"), { name });
  loadLevelsManager();
  initAttendance();
  initStudentsManager();
};

/* ================= تشغيل ================= */
initAttendance();
initStudentsManager();
loadClassesManager();
loadLevelsManager();
