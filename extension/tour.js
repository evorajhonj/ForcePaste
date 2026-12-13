// A self-contained demo: no clipboard access, real snippets or simulated page input.
(() => {
  const find = id => document.getElementById(id);
  const dialog = find('help-menu');
  const steps = [...dialog.querySelectorAll('.tour-step')];
  const titles = ['Find a snippet', 'Write code', 'Type safely', 'Keep a backup'];
  const examples = [['Greeting', 'Hello, team!'], ['Code review', 'Thanks for the patch!']];
  const query = find('practice-query');
  let current = 0;
  let selected = 0;

  function step(index) {
    if (index === steps.length) return dialog.close();
    current = index;
    steps.forEach((node, i) => { node.hidden = i !== current; });
    find('help-title').textContent = titles[index];
    find('step-number').textContent = `QUICK TOUR   ${index + 1} / ${steps.length}`;
    find('prev-step').hidden = index === 0;
    find('reset-app').hidden = index !== 0;
    find('next-step').textContent = index === steps.length - 1 ? 'Done' : 'Next';
    find('next-step').focus();
  }

  function finish(example) {
    find('practice-result').textContent = 'Sample: ' + example[1];
    find('practice').hidden = true;
    find('try-menu').hidden = false;
    find('next-step').focus();
  }

  function filter(direction = 0) {
    const rows = examples.filter(([name]) => name.toLowerCase().includes(query.value.toLowerCase()));
    const list = find('examples');
    list.replaceChildren();
    if (!rows.length) {
      list.textContent = 'Try “review” or “greeting”.';
      return;
    }
    selected = direction ? (selected + rows.length + direction) % rows.length : 0;
    rows.forEach((example, i) => {
      const button = document.createElement('button');
      button.textContent = example[0];
      button.classList.toggle('selected', i === selected);
      button.onclick = () => finish(example);
      list.append(button);
    });
  }

  function practice() {
    find('try-menu').hidden = true;
    find('practice').hidden = false;
    find('practice-result').textContent = '';
    query.value = '';
    filter();
    query.focus();
  }

  query.oninput = () => filter();
  dialog.addEventListener('keydown', e => {
    if (current !== 0 || e.isComposing) return;
    if (e.altKey && e.code === 'KeyP') {
      e.preventDefault();
      practice();
    } else if (e.target === query) {
      if (e.key === 'Enter') {
        e.preventDefault();
        find('examples').querySelector('.selected')?.click();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        filter(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        find('practice').hidden = true;
        find('try-menu').hidden = false;
        find('try-menu').focus();
      }
    }
  });
  find('try-menu').onclick = practice;
  find('help-btn').onclick = () => {
    find('practice-result').textContent = '';
    find('practice').hidden = true;
    find('try-menu').hidden = false;
    dialog.showModal();
    step(0);
  };
  find('next-step').onclick = () => step(current + 1);
  find('prev-step').onclick = () => step(current - 1);
  find('close-help-menu').onclick = () => dialog.close();
})();
