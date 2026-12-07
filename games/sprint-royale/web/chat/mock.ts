"use client";
// Trackside Chat's local simulation: a mock with no server, as in slots-demo.
// A real chat replaces this hook with a transport; nothing leaves the page.
import { useEffect, useRef, useState } from "react";
import type { Translate } from "../session";

export type ConnectionStatus = "online" | "connecting" | "offline";
export type DeliveryStatus = "sending" | "sent" | "failed";
export type ChatScenario =
  | "open"
  | "empty"
  | "connecting"
  | "offline"
  | "sending"
  | "failed";

export type ChatMessageData = {
  id: string;
  username: string;
  initial: string;
  /** The avatar's colour slot. */
  avatar: string;
  content: string;
  timestamp: string;
  own: boolean;
  delivery?: DeliveryStatus;
};

export const MAX_MESSAGE = 280;

const scenarios: readonly ChatScenario[] = [
  "open",
  "empty",
  "connecting",
  "offline",
  "sending",
  "failed",
];

/** The development preview's scenario from `?chat=`, else the usual room. */
export const chatScenario = (value: string | null): ChatScenario =>
  scenarios.find((scenario) => scenario === value) ?? "open";

function mockMessages(scenario: ChatScenario, t: Translate): ChatMessageData[] {
  if (scenario === "empty") return [];
  const you = t("sprint-royale.chat.you");
  const other = (id: "lina" | "blue" | "hanea"): ChatMessageData => {
    const username = t(`sprint-royale.chat.mock.${id}.name`);
    return {
      id,
      username,
      initial: username.charAt(0),
      avatar: `chat-avatar-${id}`,
      content: t(`sprint-royale.chat.mock.${id}`),
      timestamp: "12:04",
      own: false,
    };
  };
  const own = (id: string, content: string, delivery: DeliveryStatus) => ({
    id,
    username: you,
    initial: you.charAt(0),
    avatar: "chat-avatar-you",
    content,
    timestamp: "12:04",
    own: true,
    delivery,
  });
  const messages = [
    other("lina"),
    other("blue"),
    own("you", t("sprint-royale.chat.mock.you"), "sent"),
    other("hanea"),
  ];
  if (scenario === "sending" || scenario === "failed")
    messages.push(
      own("preview-delivery", t("sprint-royale.chat.mock.delivery"), scenario)
    );
  return messages;
}

export function useMockChat(scenario: ChatScenario, t: Translate) {
  const [messages, setMessages] = useState(() => mockMessages(scenario, t));
  const [connection, setConnection] = useState<ConnectionStatus>(
    scenario === "offline" || scenario === "connecting" ? scenario : "online"
  );
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function finishDelivery(id: string) {
    timers.current.push(
      setTimeout(() => {
        setMessages((current) =>
          current.map((message) =>
            message.id === id ? { ...message, delivery: "sent" } : message
          )
        );
      }, 900)
    );
  }
  function send(content: string) {
    const text = content.trim().slice(0, MAX_MESSAGE);
    if (!text || connection !== "online") return false;
    const id = crypto.randomUUID();
    const you = t("sprint-royale.chat.you");
    setMessages((current) => [
      ...current,
      {
        id,
        username: you,
        initial: you.charAt(0),
        avatar: "chat-avatar-you",
        own: true,
        content: text,
        delivery: "sending",
        timestamp: new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
      },
    ]);
    finishDelivery(id);
    return true;
  }
  function retry(id: string) {
    if (connection !== "online") return;
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, delivery: "sending" } : message
      )
    );
    finishDelivery(id);
  }
  function reconnect() {
    setConnection("connecting");
    timers.current.push(setTimeout(() => setConnection("online"), 1100));
  }
  return { messages, connection, send, retry, reconnect };
}
