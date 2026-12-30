/* Окошко с IP сервера: нажатие копирует адрес */
const NOTE_TIME = 2000;

function initIp(box) {
  const note = box.querySelector("small");
  const address = box.querySelector("code");
  let normalText = "";
  let timer = 0;

  function showNote(text, copied) {
    if (!timer) normalText = note.textContent;
    clearTimeout(timer);
    note.textContent = text;
    box.classList.toggle("copied", copied);
    timer = setTimeout(() => {
      timer = 0;
      note.textContent = normalText;
      box.classList.remove("copied");
    }, NOTE_TIME);
  }

  box.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      showNote("Скопировано!", true);
    } catch {
      // браузер запретил копирование: выделяем, чтобы осталось нажать «Копировать»
      getSelection().selectAllChildren(address);
      showNote("Скопируйте выделенное", false);
    }
  });
}

document.querySelectorAll(".ip").forEach(initIp);
