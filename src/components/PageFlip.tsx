import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

type PageFlipProps = {
  pages: ReactNode[];
  initialPage?: number;
  onPageChange?: (page: number) => void;
};

type TurnDirection = "next" | "previous";

export default function PageFlip({ pages, initialPage = 0, onPageChange }: PageFlipProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<number | null>(null);
  const swiped = useRef(false);
  const turnTimer = useRef<number | null>(null);
  const [singlePage, setSinglePage] = useState(false);
  const [page, setPage] = useState(() => Math.max(0, Math.min(initialPage, pages.length - 1)));
  const [turning, setTurning] = useState<TurnDirection | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => setSinglePage(frame.clientWidth < 420);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (turnTimer.current !== null) window.clearTimeout(turnTimer.current);
    },
    [],
  );

  const start = singlePage ? page : page - (page % 2);
  const rightIndex = start;
  const leftIndex = start + 1;
  const leftPage = !singlePage ? pages[leftIndex] : undefined;
  const rightPage = pages[rightIndex];
  const hasPrevious = singlePage ? page > 0 : start > 0;
  const hasNext = singlePage ? page < pages.length - 1 : start + 2 < pages.length;
  const nextIndex = singlePage ? page + 1 : start + 2;
  const previousIndex = singlePage ? page - 1 : start - 2;
  const flipFront = turning === "next" ? (singlePage ? rightPage : leftPage) : rightPage;
  const flipBack = turning === "next" ? pages[nextIndex] : pages[previousIndex];

  const pageIndicator = useMemo(() => {
    if (singlePage) return `${rightIndex + 1} / ${pages.length}`;
    const last = Math.min(leftIndex, pages.length - 1);
    return `${rightIndex + 1}–${last + 1} / ${pages.length}`;
  }, [leftIndex, pages.length, rightIndex, singlePage]);

  function go(direction: TurnDirection) {
    if (turning) return;
    const available = direction === "next" ? hasNext : hasPrevious;
    if (!available) return;
    const target = direction === "next" ? nextIndex : previousIndex;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPage(target);
      onPageChange?.(target);
      return;
    }
    setTurning(direction);
    turnTimer.current = window.setTimeout(() => {
      setPage(target);
      onPageChange?.(target);
      setTurning(null);
      turnTimer.current = null;
    }, 560);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLElement && event.target.closest("button")) return;
    pointerStart.current = event.clientX;
    swiped.current = false;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (pointerStart.current === null) return;
    const distance = event.clientX - pointerStart.current;
    pointerStart.current = null;
    if (distance < -44) {
      swiped.current = true;
      go("next");
    } else if (distance > 44) {
      swiped.current = true;
      go("previous");
    }
  }

  function onBookClick(event: MouseEvent<HTMLDivElement>) {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (event.target instanceof HTMLElement && event.target.closest("button")) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickedLeft = event.clientX < rect.left + rect.width / 2;
    if (singlePage || clickedLeft) go("next");
    else go("previous");
  }

  return (
    <section
      className={`page-flip-reader ${singlePage ? "single-page" : "double-page"}`}
      ref={frameRef}
      aria-label="قارئ صفحات القرآن"
    >
      <div
        className="mushaf-book"
        role="application"
        aria-label="قارئ صفحات القرآن، استخدم الأسهم لقلب الصفحات"
        onClick={onBookClick}
        onPointerCancel={() => {
          pointerStart.current = null;
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            go("next");
            return;
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            go("next");
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            go("previous");
          }
        }}
        tabIndex={0}
      >
        {!singlePage && <div className="mushaf-spine" aria-hidden="true" />}
        {!singlePage && leftPage !== undefined && (
          <div className="mushaf-leaf mushaf-leaf-left">{leftPage}</div>
        )}
        {rightPage !== undefined && (
          <div className="mushaf-leaf mushaf-leaf-right">{rightPage}</div>
        )}
        {turning && flipFront !== undefined && (
          <div
            className={`mushaf-turn-sheet ${turning === "next" ? "turn-next" : "turn-previous"} ${singlePage ? "turn-single" : ""}`}
          >
            <div className="mushaf-turn-face">{flipFront}</div>
            <div className="mushaf-turn-back">{flipBack}</div>
          </div>
        )}
      </div>
      <div className="mushaf-controls">
        <button
          className="mushaf-control-button"
          onClick={() => go("previous")}
          disabled={!hasPrevious || !!turning}
          aria-label="الصفحة السابقة"
        >
          <ArrowRight size={17} />
          <span>السابق</span>
        </button>
        <span className="mushaf-page-count" aria-live="polite">
          {pageIndicator}
        </span>
        <button
          className="mushaf-control-button"
          onClick={() => go("next")}
          disabled={!hasNext || !!turning}
          aria-label="الصفحة التالية"
        >
          <span>التالي</span>
          <ArrowLeft size={17} />
        </button>
      </div>
      <p className="mushaf-hint">اسحب الصفحة أو استخدم الأسهم للتنقل</p>
    </section>
  );
}
