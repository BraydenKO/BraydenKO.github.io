const manuscript = document.querySelector(".manuscript");
const words = [...manuscript.querySelectorAll(".word-line button")];
const [back, next] = manuscript.querySelectorAll(".slip-nav button");
let phrase = 0;
function selectPhrase(index) {
  phrase = index;
  const selected = words[index];
  for (const word of words) word.setAttribute("aria-pressed", String(word === selected));
  manuscript.querySelector("[lang=grc]").textContent = selected.dataset.greek;
  manuscript.querySelector("i").textContent = selected.dataset.gloss;
  manuscript.querySelector(".slip-nav output").textContent = index + 1;
  back.disabled = index === 0;
  next.disabled = index === words.length - 1;
}
words.forEach((word, index) => (word.onclick = () => selectPhrase(index)));
back.onclick = () => selectPhrase(phrase - 1);
next.onclick = () => selectPhrase(phrase + 1);

const dictionary = document.querySelector(".dictionary");
const slips = [...dictionary.querySelectorAll("details")];
let entry = 0;
function turnSlip(step) {
  slips[entry].open = false;
  slips[entry].hidden = true;
  entry = (entry + step + slips.length) % slips.length;
  slips[entry].hidden = false;
  dictionary.querySelector("output").textContent = entry + 1;
}
const [previousEntry, nextEntry] = dictionary.querySelectorAll(".slip-nav button");
previousEntry.onclick = () => turnSlip(-1);
nextEntry.onclick = () => turnSlip(1);
const slider = document.querySelector(".metamer input");
slider.addEventListener("input", () => slider.parentElement.style.setProperty("--split", slider.value + "%"));
