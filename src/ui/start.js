// Última parte a carregar: liga as telas ao motor.
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic) })
window.nexo.onState(onState)
// A abertura sai quando as telas têm o que mostrar, e nunca passa de 4 segundos.
const splash = $('#splash'), born = Date.now()
const reveal = () => setTimeout(() => { splash.classList.add('out'); setTimeout(() => splash.remove(), 400) }, S && (!S.settings.anim || S.settings.light) ? 0 : Math.max(0, 1100 - (Date.now() - born)))
const waiting = setInterval(() => { if (C || (S && S.catalogError) || Date.now() - born > 4000) { clearInterval(waiting); reveal() } }, 60)
call('state').then(onState)
