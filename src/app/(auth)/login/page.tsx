"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";

type Message = {
  role: "user" | "bot";
  content: string;
};

export default function RoleplayChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "bot", content: "안녕하세요! 무엇을 도와드릴까요?" },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // 메시지 전송 핸들러
  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;

    // 1. 사용자 메시지 추가
    setMessages((prev) => [...prev, { role: "user", content: input }]);
    setInput("");
    setIsTyping(true);

    // 2. 컴퓨터(챗봇)이 'Typing...' 후 응답(여기선 딜레이로 예시)
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { role: "bot", content: "챗봇의 대답 예시입니다. 입력에 반응하는 응답을 여기에 넣으세요." },
      ]);
      setIsTyping(false);
    }, 1500);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Roleplay Chat</CardTitle>
        <CardDescription>컴퓨터와 역할놀이 대화를 할 수 있습니다!</CardDescription>
      </CardHeader>
      <CardContent>
        <div style={{ minHeight: 200, marginBottom: 16 }}>
          {messages.map((m, i) => (
            <div key={i} style={{ textAlign: m.role === "bot" ? "left" : "right" }}>
              <span>
                <b>{m.role === "bot" ? "컴퓨터" : "나"}:</b> {m.content}
              </span>
            </div>
          ))}
          {isTyping && (
            <div style={{ color: "#888", marginTop: 4 }}>
              컴퓨터: Typing...
            </div>
          )}
        </div>
        <form onSubmit={handleSend} style={{ display: "flex", gap: 8 }}>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="메시지를 입력하세요..."
            autoFocus
          />
          <Button type="submit">전송</Button>
        </form>
      </CardContent>
    </Card>
  );
}
