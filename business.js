'use strict';
(() => {
  const search = document.querySelector('#business-search');
  const topic = document.querySelector('#business-topic');
  if (!search || !topic) return;
  const cards = [...document.querySelectorAll('[data-business-issue]')].map(card => ({
    element: card,
    text: (card.dataset.search || card.textContent).toLocaleLowerCase('zh-CN'),
    topics: JSON.parse(card.dataset.topics)
  }));
  const filter = () => {
    const term = search.value.trim().toLocaleLowerCase('zh-CN');
    let visible = 0;
    for (const card of cards) {
      const matches = card.text.includes(term) && (!topic.value || card.topics.includes(topic.value));
      card.element.hidden = !matches;
      if (matches) visible++;
    }
    document.querySelector('#business-count').textContent = `${visible} 期`;
    document.querySelector('#business-no-result').hidden = visible > 0;
  };
  search.addEventListener('input', filter);
  topic.addEventListener('change', filter);
})();
