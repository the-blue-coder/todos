/**
 * Animation helpers built on the Web Animations API.
 * `flip` animates every [data-id] element from its old position to its new one
 * around any DOM mutation (FLIP technique), even if the elements are re-created.
 */
const Motion = (() => {
  const EASING = 'cubic-bezier(.2, .8, .2, 1)';

  const snapshot = (container) => new Map(
    [...container.querySelectorAll('[data-id]')]
      .map((el) => [el.dataset.id, el.getBoundingClientRect()]),
  );

  function flip(container, mutate, duration = 220) {
    const before = snapshot(container);
    mutate();

    container.querySelectorAll('[data-id]').forEach((el) => {
      const prev = before.get(el.dataset.id);
      if (!prev) return;
      const now = el.getBoundingClientRect();
      const dx = prev.left - now.left;
      const dy = prev.top - now.top;
      if (!dx && !dy) return;
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration, easing: EASING },
      );
    });
  }

  function enter(el) {
    el?.animate(
      [
        { opacity: 0, transform: 'translateY(-8px) scale(.96)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 240, easing: EASING },
    );
  }

  function exit(el) {
    return el.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(.9)' },
      ],
      { duration: 180, easing: EASING, fill: 'forwards' },
    ).finished;
  }

  return { EASING, flip, enter, exit };
})();
