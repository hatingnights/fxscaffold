const byId = (id) => document.getElementById(id);

function post(endpoint) {
  return fetch(`https://${GetParentResourceName()}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: '{}',
  }).catch((error) => console.error(endpoint, error));
}

window.addEventListener('message', ({ data }) => {
  if (data.action === 'open') {
    byId('title').textContent = data.title;
    byId('ping').textContent = data.ping;
    byId('close').textContent = data.close;
    byId('result').textContent = '';
    byId('panel').hidden = false;
  } else if (data.action === 'result') {
    byId('result').textContent = data.text;
  } else if (data.action === 'close') {
    byId('panel').hidden = true;
  }
});

byId('ping').addEventListener('click', () => post('ping'));
byId('close').addEventListener('click', () => post('close'));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !byId('panel').hidden) post('close');
});
