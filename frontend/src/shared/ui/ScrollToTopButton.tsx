import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { Icon } from "@/shared/ui/Icon";
import { IconButton } from "@/shared/ui/IconButton";

function scrollThreshold() {
  return Math.max(480, window.innerHeight);
}

export function ScrollToTopButton() {
  const location = useLocation();
  const [visible, setVisible] = useState(() => window.scrollY > scrollThreshold());

  useLayoutEffect(() => {
    setVisible(window.scrollY > scrollThreshold());
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > scrollThreshold());
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return createPortal(
    <div className={`iba-scroll-top${visible ? " iba-scroll-top--visible" : ""}`}>
      <IconButton
        label="Наверх"
        variant="filled"
        color="iba"
        size="xl"
        className="iba-scroll-top__btn"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <Icon name="up" size={24} />
      </IconButton>
    </div>,
    document.body,
  );
}