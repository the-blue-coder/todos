/**
 * Trello-like pointer drag & drop for `.card` elements between `.list` containers.
 * The card lifts and tilts, follows the pointer, a placeholder opens a slot
 * while sibling cards slide out of the way, then the card glides into place.
 */
const DragController = (() => {
  const DRAG_THRESHOLD = 5;
  const SCROLL_EDGE = 48;
  const SCROLL_STEP = 12;

  function init({ board, onDrop }) {
    let pending = null;
    let drag = null;
    let justDragged = false;

    board.addEventListener('pointerdown', (e) => {
      justDragged = false;
      if (e.button !== 0 || e.target.closest('button, input, textarea, select')) return;
      const card = e.target.closest('.list .card');
      if (card) pending = { card, x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointermove', (e) => {
      if (drag) return moveDrag(e);
      if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > DRAG_THRESHOLD) {
        startDrag(e);
      }
    });

    window.addEventListener('pointerup', () => {
      pending = null;
      if (drag) endDrag();
    });

    // A drag must not also count as a click that opens the card.
    window.addEventListener('click', (e) => {
      if (!justDragged) return;
      justDragged = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);

    function startDrag(e) {
      const { card } = pending;
      pending = null;

      const rect = card.getBoundingClientRect();
      const placeholder = document.createElement('div');
      placeholder.className = 'card-placeholder';
      placeholder.style.height = `${rect.height}px`;
      card.before(placeholder);
      document.body.append(card);

      Object.assign(card.style, {
        width: `${rect.width}px`,
        left: `${rect.left}px`,
        top: `${rect.top}px`,
      });
      card.classList.add('card--dragging');
      document.body.classList.add('is-dragging');

      drag = { card, placeholder, offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top };
      moveDrag(e);
    }

    function moveDrag(e) {
      const { card, placeholder, offsetX, offsetY } = drag;
      card.style.left = `${e.clientX - offsetX}px`;
      card.style.top = `${e.clientY - offsetY}px`;

      const list = listAt(e.clientX, e.clientY);
      if (!list) return;

      autoScroll(list, e.clientY);
      const next = cardAfter(list, e.clientY);
      if (placeholder.parentNode === list && placeholder.nextElementSibling === next) return;

      Motion.flip(board, () => list.insertBefore(placeholder, next));
    }

    function endDrag() {
      const { card, placeholder } = drag;
      drag = null;
      justDragged = true;

      const list = placeholder.parentNode;
      const index = [...list.children].indexOf(placeholder);
      const target = placeholder.getBoundingClientRect();

      const glide = card.animate(
        [
          { left: card.style.left, top: card.style.top, transform: getComputedStyle(card).transform },
          { left: `${target.left}px`, top: `${target.top}px`, transform: 'none' },
        ],
        { duration: 200, easing: Motion.EASING },
      );

      glide.onfinish = () => {
        placeholder.replaceWith(card);
        card.classList.remove('card--dragging');
        card.removeAttribute('style');
        document.body.classList.remove('is-dragging');
        onDrop({ id: card.dataset.id, status: list.dataset.status, index });
      };
    }

    function listAt(x, y) {
      return document.elementFromPoint(x, y)?.closest('.column')?.querySelector('.list') ?? null;
    }

    /** First card whose vertical middle is below the pointer (layout positions, ignoring transforms). */
    function cardAfter(list, clientY) {
      const y = clientY - list.getBoundingClientRect().top + list.scrollTop;
      return [...list.querySelectorAll('.card')]
        .find((c) => y < c.offsetTop + c.offsetHeight / 2) ?? null;
    }

    function autoScroll(list, clientY) {
      const { top, bottom } = list.getBoundingClientRect();
      if (clientY < top + SCROLL_EDGE) list.scrollTop -= SCROLL_STEP;
      else if (clientY > bottom - SCROLL_EDGE) list.scrollTop += SCROLL_STEP;
    }
  }

  return { init };
})();
