export function createSmartSelect({ element, placeholder = "اختر...", items = [], onChange }) {
  const wrapper = document.createElement("div");
  wrapper.className = "smart-select";

  const trigger = document.createElement("div");
  trigger.className = "input smart-select-trigger";
  trigger.innerHTML = `<span>${placeholder}</span> <span>▾</span>`;

  const menu = document.createElement("div");
  menu.className = "smart-select-menu";

  const searchBox = document.createElement("div");
  searchBox.className = "smart-select-search";
  searchBox.innerHTML = `<input class="input" placeholder="بحث...">`;

  const optionsBox = document.createElement("div");
  optionsBox.className = "smart-select-options";

  menu.appendChild(searchBox);
  menu.appendChild(optionsBox);

  wrapper.appendChild(trigger);
  wrapper.appendChild(menu);

  element.replaceWith(wrapper);

  let current = null;

  function render(list) {
    optionsBox.innerHTML = "";
    list.forEach(item => {
      const opt = document.createElement("div");
      opt.className = "smart-select-option";
      opt.innerHTML = `${item.icon || ""} ${item.label}`;
      opt.onclick = () => select(item);
      optionsBox.appendChild(opt);
    });
  }

  function select(item) {
    current = item;
    trigger.querySelector("span").innerHTML = `${item.icon || ""} ${item.label}`;
    wrapper.classList.remove("open");
    onChange?.(item);
  }

  searchBox.querySelector("input").addEventListener("input", e => {
    const q = e.target.value.toLowerCase();
    render(items.filter(i => i.label.toLowerCase().includes(q)));
  });

  trigger.onclick = () => wrapper.classList.toggle("open");

  document.addEventListener("click", e => {
    if (!wrapper.contains(e.target)) wrapper.classList.remove("open");
  });

  render(items);

  return {
    setItems(newItems) {
      items = newItems;
      render(items);
    },
    setValue(val) {
      const found = items.find(i => i.value === val);
      if (found) select(found);
    },
    getValue() {
      return current?.value;
    }
  };
}
