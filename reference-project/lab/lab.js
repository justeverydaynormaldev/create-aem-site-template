const locale = document.querySelector('#locale');
const context = document.querySelector('#context');
const width = document.querySelector('#width');
const preview = document.querySelector('#preview');
function update() {
  preview.src = '/fixture/' + locale.value + '?context=' + context.value;
  preview.style.width = width.value;
}
for (const control of [locale, context, width]) control.addEventListener('change', update);
