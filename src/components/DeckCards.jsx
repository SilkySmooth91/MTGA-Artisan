import { useEffect, useRef, useState } from "react";

const PREVIEW_WIDTH = 244;
const PREVIEW_HEIGHT = 340;
const PREVIEW_GAP = 16;
const PREVIEW_MARGIN = 8;

function getPreviewPosition(anchor, imageCount) {
  const rect = anchor.getBoundingClientRect();
  const width = PREVIEW_WIDTH * imageCount;
  const viewportWidth = document.documentElement.clientWidth;

  let left = rect.right + PREVIEW_GAP;
  if (left + width > viewportWidth - PREVIEW_MARGIN) {
    left = Math.max(rect.left - width - PREVIEW_GAP, PREVIEW_MARGIN);
  }

  const top = Math.max(
    Math.min(
      rect.top + rect.height / 2 - PREVIEW_HEIGHT / 2,
      window.innerHeight - PREVIEW_HEIGHT - PREVIEW_MARGIN,
    ),
    PREVIEW_MARGIN,
  );

  return { top, left, width };
}

function CardImage({ src, name }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="card-image">
      <span aria-hidden={!failed}>
        {failed ? `Image not available for ${name}` : name}
      </span>
      {!failed && <img src={src} alt={name} onError={() => setFailed(true)} />}
    </span>
  );
}

function CardImages({ card }) {
  return card.images.map((src) => (
    <CardImage key={src} src={src} name={card.name} />
  ));
}

function ManaCost({ symbols }) {
  if (!symbols.length) return null;

  return (
    <span className="deck-card-cost">
      {symbols.map((symbol, index) =>
        symbol === "//" ? (
          <span key={index}>//</span>
        ) : (
          <img
            key={index}
            src={`https://svgs.scryfall.io/card-symbols/${symbol.replace(/[{}/]/g, "")}.svg`}
            alt={symbol}
            width="15"
            height="15"
          />
        ),
      )}
    </span>
  );
}

function CardSection({ section, handlers }) {
  if (!section.count) return null;

  return (
    <section className="deck-card-section">
      <h3>
        {section.title} <span>({section.count})</span>
      </h3>
      <ul>
        {section.cards.map((card) => (
          <li key={card.name}>
            <button type="button" className="deck-card-row" {...handlers(card)}>
              <span className="deck-card-quantity">{card.quantity}</span>
              <span className="deck-card-name">{card.name}</span>
              <ManaCost symbols={card.manaCost} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DeckCards({
  mainboardCount,
  mainboard,
  sideboard,
  companion,
}) {
  const [preview, setPreview] = useState(null);
  const [modalCard, setModalCard] = useState(null);
  const pointerRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (modalCard) dialogRef.current?.showModal();
  }, [modalCard]);

  useEffect(() => {
    if (!preview) return undefined;

    const hide = () => setPreview(null);
    const hideOnEscape = (event) => {
      if (event.key === "Escape") hide();
    };

    window.addEventListener("scroll", hide, { passive: true });
    window.addEventListener("keydown", hideOnEscape);
    return () => {
      window.removeEventListener("scroll", hide);
      window.removeEventListener("keydown", hideOnEscape);
    };
  }, [preview]);

  const showPreview = (card, row) => {
    const anchor = row.querySelector(".deck-card-name");
    setPreview({ card, ...getPreviewPosition(anchor, card.images.length) });
  };

  // A mouse hovers for the floating preview; taps (and Enter) open the dialog.
  const handlers = (card) => ({
    onPointerDown: (event) => {
      pointerRef.current = event.pointerType;
    },
    onPointerEnter: (event) => {
      if (event.pointerType === "mouse") {
        showPreview(card, event.currentTarget);
      }
    },
    onPointerLeave: (event) => {
      if (event.pointerType !== "mouse") return;
      pointerRef.current = null;
      setPreview(null);
    },
    onFocus: (event) => {
      if (event.currentTarget.matches(":focus-visible")) {
        showPreview(card, event.currentTarget);
      }
    },
    onBlur: () => setPreview(null),
    onClick: () => {
      if (pointerRef.current !== "mouse") {
        setPreview(null);
        setModalCard(card);
      }
      pointerRef.current = null;
    },
  });

  return (
    <div className="deck-cards">
      <section aria-labelledby="mainboard-heading">
        <h2 id="mainboard-heading">Mainboard ({mainboardCount})</h2>
        <div className="deck-mainboard">
          {mainboard.map((section) => (
            <CardSection
              key={section.title}
              section={section}
              handlers={handlers}
            />
          ))}
        </div>
      </section>

      {(companion.count > 0 || sideboard.count > 0) && (
        <div className="deck-side">
          <CardSection section={companion} handlers={handlers} />
          <CardSection section={sideboard} handlers={handlers} />
        </div>
      )}

      {preview && (
        <div
          className="card-preview"
          aria-hidden="true"
          style={{
            top: preview.top,
            left: preview.left,
            width: preview.width,
          }}
        >
          <CardImages card={preview.card} />
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="card-modal"
        aria-label={modalCard?.name}
        onClick={() => dialogRef.current.close()}
        onClose={() => setModalCard(null)}
      >
        {modalCard && (
          <>
            <div className="card-modal-images">
              <CardImages card={modalCard} />
            </div>
            <button type="button" className="card-modal-close">
              Close
            </button>
          </>
        )}
      </dialog>
    </div>
  );
}
