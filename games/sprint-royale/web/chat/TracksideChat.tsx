"use client";
// Trackside Chat: the launcher on the console and the chat panel beside the
// stage (slots-demo's chat). It is a local mock: see ./mock.ts.
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type Ref,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { developmentPreview } from "../config";
import { usePanelClose } from "../dialogs";
import { type Rect } from "../layout";
import { Art, useGameSession } from "../session";
import { chatArt } from "../sprites";
import {
  chatScenario,
  MAX_MESSAGE,
  useMockChat,
  type ChatMessageData,
  type ChatScenario,
  type ConnectionStatus,
  type DeliveryStatus,
} from "./mock";

function ChatIcon({
  slot,
  spinning = false,
}: {
  slot: string;
  spinning?: boolean;
}) {
  return (
    <Art
      slot={slot}
      width={24}
      height={24}
      className={spinning ? "sr-chat-spinning" : "sr-chat-icon"}
    />
  );
}

type ChatButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  frames: {
    default: string;
    hover?: string;
    pressed?: string;
    active?: string;
    disabled?: string;
  };
  active?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

function ChatArtworkButton({
  frames,
  active,
  children,
  className = "",
  disabled,
  ...props
}: ChatButtonProps) {
  const fill = "absolute inset-0 h-full w-full";
  return (
    <button
      type="button"
      {...props}
      disabled={disabled}
      className={`sr-chat-artworkButton ${className}`}
      data-active={active || undefined}
    >
      <Art
        slot={
          disabled && frames.disabled
            ? frames.disabled
            : active && frames.active
              ? frames.active
              : frames.default
        }
        className={fill}
      />
      {frames.hover && !disabled && !active ? (
        <Art slot={frames.hover} className={`${fill} sr-chat-hoverFrame`} />
      ) : null}
      {frames.pressed && !disabled ? (
        <Art slot={frames.pressed} className={`${fill} sr-chat-pressedFrame`} />
      ) : null}
      {children}
    </button>
  );
}

function ChatHeader({
  connection,
  onClose,
}: {
  connection: ConnectionStatus;
  onClose: () => void;
}) {
  const { t } = useGameSession();
  return (
    <header className="sr-chat-header">
      <Art
        slot={chatArt.header}
        className="sr-chat-headerArt absolute inset-0 h-full w-full"
      />
      <span className="sr-chat-chatEmblem">
        <ChatIcon slot={chatArt.icons.chat} />
      </span>
      <div className="sr-chat-headingText">
        <h2 id="sprint-royale-chat-title">{t("sprint-royale.chat.title")}</h2>
        <p>
          <span
            className="sr-chat-statusDot"
            data-online={connection === "online"}
          />
          {t("sprint-royale.brand")}
        </p>
      </div>
      <ChatArtworkButton
        frames={{ default: chatArt.close }}
        className="sr-chat-close"
        onClick={onClose}
        aria-label={t("sprint-royale.chat.close")}
      />
    </header>
  );
}

function ChatRoomInfo({
  connection,
  onReconnect,
}: {
  connection: ConnectionStatus;
  onReconnect: () => void;
}) {
  const { t } = useGameSession();
  return (
    <>
      <div className="sr-chat-room">
        <strong>{t("sprint-royale.chat.room")}</strong>
        <span role="status">{t(`sprint-royale.chat.${connection}`)}</span>
      </div>
      <div
        className={`sr-chat-notice ${connection === "offline" ? "sr-chat-offline" : ""}`}
      >
        <ChatIcon
          slot={
            connection === "online"
              ? chatArt.icons.flag
              : connection === "offline"
                ? chatArt.icons.offline
                : chatArt.icons.loader
          }
          spinning={connection === "connecting"}
        />
        <span>{t(`sprint-royale.chat.notice.${connection}`)}</span>
        {connection === "offline" ? (
          <button type="button" onClick={onReconnect}>
            {t("sprint-royale.chat.reconnect")}
          </button>
        ) : null}
      </div>
    </>
  );
}

function ChatDeliveryStatus({
  delivery,
  onRetry,
  connection,
}: {
  delivery: DeliveryStatus;
  onRetry: () => void;
  connection: ConnectionStatus;
}) {
  const { t } = useGameSession();
  return (
    <div
      className="sr-chat-delivery"
      data-failed={delivery === "failed"}
      aria-live="polite"
    >
      <ChatIcon
        slot={
          delivery === "sent"
            ? chatArt.icons.check
            : delivery === "sending"
              ? chatArt.icons.loader
              : chatArt.icons.retry
        }
        spinning={delivery === "sending"}
      />
      {delivery === "sent" ? (
        t("sprint-royale.chat.sent")
      ) : delivery === "sending" ? (
        t("sprint-royale.chat.sending")
      ) : (
        <>
          {t("sprint-royale.chat.notSent")}{" "}
          <button
            type="button"
            onClick={onRetry}
            disabled={connection !== "online"}
          >
            {t("sprint-royale.chat.retry")}
          </button>
        </>
      )}
    </div>
  );
}

function ChatEmptyStatus() {
  const { t } = useGameSession();
  return (
    <div className="sr-chat-empty">
      <span className="sr-chat-emptyIcon">
        <ChatIcon slot={chatArt.icons.chat} />
      </span>
      <h3>{t("sprint-royale.chat.empty.title")}</h3>
      <p>{t("sprint-royale.chat.empty.text")}</p>
    </div>
  );
}

function ChatMessage({
  message,
  onRetry,
  connection,
}: {
  message: ChatMessageData;
  onRetry: (id: string) => void;
  connection: ConnectionStatus;
}) {
  return (
    <li className="sr-chat-message" data-own={message.own}>
      <span
        className="sr-chat-avatar"
        style={{ backgroundColor: `var(--game-${message.avatar})` }}
        aria-hidden="true"
      >
        {message.initial}
      </span>
      <div className="sr-chat-messageBody">
        <div className="sr-chat-messageMeta">
          <strong>{message.username}</strong>
          <time>{message.timestamp}</time>
        </div>
        <p className="sr-chat-bubble">{message.content}</p>
        {message.own && message.delivery ? (
          <ChatDeliveryStatus
            delivery={message.delivery}
            onRetry={() => onRetry(message.id)}
            connection={connection}
          />
        ) : null}
      </div>
    </li>
  );
}

function ChatMessageList({
  messages,
  connection,
  onRetry,
}: {
  messages: ChatMessageData[];
  connection: ConnectionStatus;
  onRetry: (id: string) => void;
}) {
  const { t } = useGameSession();
  const feed = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [messages]);
  return (
    <div
      className="sr-chat-feed"
      ref={feed}
      role="log"
      aria-label={t("sprint-royale.chat.feed")}
      aria-live="polite"
      tabIndex={0}
    >
      {messages.length ? (
        <ol>
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              onRetry={onRetry}
              connection={connection}
            />
          ))}
        </ol>
      ) : (
        <ChatEmptyStatus />
      )}
    </div>
  );
}

const emoji = ["🏁", "🏆", "👏", "🎉", "😊", "💙"];

function ChatComposer({
  connection,
  onSend,
}: {
  connection: ConnectionStatus;
  onSend: (text: string) => boolean;
}) {
  const { t } = useGameSession();
  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const disabled = connection !== "online";
  return (
    <form
      className="sr-chat-composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (onSend(text)) {
          setText("");
          setShowEmoji(false);
          input.current?.focus();
        }
      }}
    >
      <div className="sr-chat-inputRow">
        <div className="sr-chat-inputWrap">
          <input
            ref={input}
            aria-label={t("sprint-royale.chat.input")}
            maxLength={MAX_MESSAGE}
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={disabled}
            placeholder={t(
              disabled
                ? connection === "offline"
                  ? "sprint-royale.chat.placeholder.offline"
                  : "sprint-royale.chat.placeholder.connecting"
                : "sprint-royale.chat.placeholder"
            )}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing && event.key === "Enter")
                event.preventDefault();
            }}
          />
          <button
            type="button"
            className="sr-chat-emojiToggle"
            disabled={disabled}
            aria-label={t("sprint-royale.chat.emoji")}
            aria-expanded={showEmoji}
            onClick={() => setShowEmoji(!showEmoji)}
          >
            <ChatIcon slot={chatArt.icons.smile} />
          </button>
          {showEmoji ? (
            <div
              className="sr-chat-emojiPicker"
              role="group"
              aria-label={t("sprint-royale.chat.emojiChoices")}
            >
              {emoji.map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-label={t("sprint-royale.chat.addEmoji", {
                    emoji: value,
                  })}
                  disabled={text.length + value.length > MAX_MESSAGE}
                  onClick={() => {
                    setText((current) =>
                      (current + value).slice(0, MAX_MESSAGE)
                    );
                    setShowEmoji(false);
                    input.current?.focus();
                  }}
                >
                  {value}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <ChatArtworkButton
          type="submit"
          frames={chatArt.send}
          className="sr-chat-send"
          aria-label={t("sprint-royale.chat.send")}
          disabled={disabled || !text.trim()}
        />
      </div>
      <div className="sr-chat-composerMeta">
        <span>{t("sprint-royale.chat.meta")}</span>
        <span aria-label={t("sprint-royale.chat.count")}>
          {t("sprint-royale.chat.counter", {
            count: text.length,
            max: MAX_MESSAGE,
          })}
        </span>
      </div>
    </form>
  );
}

function ChatPanel({
  panelRef: panel,
  chat,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  chat: ReturnType<typeof useMockChat>;
  onClose: () => void;
}) {
  const { t, art } = useGameSession();
  useEffect(() => {
    panel.current?.focus();
  }, [panel]);
  return (
    <section
      id="sprint-royale-chat"
      role="dialog"
      aria-modal="false"
      aria-labelledby="sprint-royale-chat-title"
      aria-describedby="sprint-royale-chat-note"
      className="sr-chat-panel"
      tabIndex={-1}
      ref={panel}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      {art(chatArt.panel) ? (
        <Art
          slot={chatArt.panel}
          className="sr-chat-shell absolute inset-0 h-full w-full"
        />
      ) : null}
      <div className="sr-chat-panelContent">
        <p id="sprint-royale-chat-note" className="sr-only">
          {t("sprint-royale.chat.note")}
        </p>
        <ChatHeader connection={chat.connection} onClose={onClose} />
        <ChatRoomInfo
          connection={chat.connection}
          onReconnect={chat.reconnect}
        />
        <ChatMessageList
          messages={chat.messages}
          connection={chat.connection}
          onRetry={chat.retry}
        />
        <ChatComposer connection={chat.connection} onSend={chat.send} />
      </div>
    </section>
  );
}

const noSubscription = () => () => {};
const noScenario = () => null;
const previewScenario = () =>
  developmentPreview
    ? new URLSearchParams(window.location.search).get("chat")
    : null;

/**
 * The launcher, inside the stage; the panel goes to `portal`, outside the
 * stage's scaled canvas. `?chat=<scenario>` opens it in development builds.
 */
export function TracksideChat({ launcherRect }: { launcherRect: Rect }) {
  const preview = useSyncExternalStore(
    noSubscription,
    previewScenario,
    noScenario
  );
  const scenario = chatScenario(preview);
  return (
    <ChatSession
      key={preview ?? "none"}
      scenario={scenario}
      initiallyOpen={preview !== null}
      launcherRect={launcherRect}
    />
  );
}

function ChatSession({
  scenario,
  initiallyOpen,
  launcherRect: rect,
}: {
  scenario: ChatScenario;
  initiallyOpen: boolean;
  launcherRect: Rect;
}) {
  const { t, portal } = useGameSession();
  const [open, setOpen] = useState(initiallyOpen);
  const [unread, setUnread] = useState(!initiallyOpen && scenario !== "empty");
  const chat = useMockChat(scenario, t);
  const panel = useRef<HTMLElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const close = usePanelClose(panel, () => {
    setOpen(false);
    launcher.current?.focus();
  });
  // The unread composite has extra canvas padding: move the canvas, not its art.
  const showUnread = unread && !open;
  return (
    <>
      <ChatArtworkButton
        ref={launcher}
        className="sprint-artwork-button"
        frames={
          showUnread ? { default: chatArt.unreadLauncher } : chatArt.launcher
        }
        active={open}
        onClick={() => {
          setUnread(false);
          if (open) close();
          else setOpen(true);
        }}
        aria-label={t(
          open ? "sprint-royale.chat.shut" : "sprint-royale.chat.open"
        )}
        aria-description={
          showUnread ? t("sprint-royale.chat.unread") : undefined
        }
        aria-expanded={open}
        aria-controls={open ? "sprint-royale-chat" : undefined}
        style={{
          position: "absolute",
          left: rect.x - (showUnread ? 2 : 0),
          top: rect.y - (showUnread ? 4 : 0),
          width: rect.width + (showUnread ? 8 : 0),
          height: rect.height + (showUnread ? 8 : 0),
          zIndex: 40,
        }}
      />
      {open && portal
        ? createPortal(
            <ChatPanel panelRef={panel} chat={chat} onClose={close} />,
            portal
          )
        : null}
    </>
  );
}
