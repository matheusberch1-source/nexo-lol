// Última parte a carregar: liga as telas ao motor.
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic) })
window.nexo.onState(onState)
call('state').then(onState)
