import { db } from "./firebase.js";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { createSmartSelect } from "./ui.js";

const sidebar = document.getElementById("sidebar");
const menuBtn = document.getElementById("menuBtn");
menuBtn.onclick = () => sidebar.classList.toggle("open");

const today = document.getElementById("today");
const dateSelect = document.getElementById("dateSelect");
today.textContent = new Date().toLocaleDateString("ar-DZ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
dateSelect.valueAsDate = new Date();

const levelWrap = document.getElementById("levelSelect");
const classWrap = document.getElementById("classSelect");
const seatsGrid = document.getElementById("seatsGrid");

let levelSelect, classSelect;

/* ================= تحميل السنوات ================= */
async function loadLevels() {
  const snap = await getDocs(collection(db, "levels"));
  const items = [];
  snap.forEach(d => items.push({ value: d.id, label: d.data().name, icon: "📚" }));

  levelSelect = createSmartSelect({
    element: levelWrap,
    placeholder: "📚 اختر السنة الدراسية",
    items,
    onChange: level => {
      classWrap.innerHTML = "";
      loadClasses(level);
    }
  });
}

/* ================= تحميل الأقسام ================= */
async function loadClasses(level) {
  seatsGrid.innerHTML = "";
  const snap = await getDocs(query(collection(db, "classes"), where("levelId", "==", level.value)));
  const items = [];
  snap.forEach(d => items.push({ value: d.id, label: d.data().name, icon: "🏷" }));

  classSelect = createSmartSelect({
    element: classWrap,
    placeholder: "🏷 اختر القسم",
    items,
    onChange: loadStudents
  });
}

/* ================= تحميل التلاميذ ================= */
async function loadStudents(cls) {
  seatsGrid.innerHTML = "";
  if (!cls) return;

  const date = dateSelect.value;

  const studentsSnap = await getDocs(query(collection(db, "students"), where("classId", "==", cls.value)));
  const attendanceSnap = await getDocs(query(
    collection(db, "attendance"),
    where("classId", "==", cls.value),
    where("date", "==", date)
  ));

  const attendance = {};
  attendanceSnap.forEach(d => attendance[d.data().studentId] = d.data().present);

  const students = [];
  studentsSnap.forEach(d => students.push({ id: d.id, ...d.data() }));
  students.sort((a,b) => a.seat - b.seat);

  students.forEach(s => {
    const present = attendance[s.id] ?? true;
    const card = document.createElement("div");
    card.className = `student ${present ? "present" : "absent"}`;
    card.innerHTML = `
      ${s.name}
      <small>مقعد ${s.seat}</small>
      <span class="badge">${present ? "حاضر" : "غائب"}</span>
    `;
    seatsGrid.appendChild(card);
  });
}

loadLevels();
