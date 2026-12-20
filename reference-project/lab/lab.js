const locale = document.querySelector('#locale');
const context = document.querySelector('#context');
const width = document.querySelector('#width');
const preview = document.querySelector('#preview');
function navigate() {
  preview.src = '/fixture/' + locale.value + '?context=' + context.value;
}
for (const control of [locale, context]) control.addEventListener('change', navigate);
// La largeur ne change pas le document ou sa position de lecture.
width.addEventListener('change', () => {preview.style.width = width.value;});
preview.addEventListener('load', () => {
  const url = new URL(preview.contentWindow.location.href);
  const match = /^\/fixture\/(en|fr)$/.exec(url.pathname);
  if (match) {
    locale.value = match[1];
    context.value = url.searchParams.get('context') || 'promotional';
  }
});
