"use client";

import { useEffect, useReducer, useRef } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { continueConversation, RolePlayInput } from "@/ai/flows/role-play-flow";
import { Loader2 } from "lucide-react";

interface Message {
  role: "user" | "model";
  content: string;
  timestamp: number;
}

interface State {
  messages: Message[];
  input: string;
  isLoading: boolean;
  isAutoMode: boolean;
  scenario: string | null;
}

type Action =
  | { type: "SET_SCENARIO"; payload: string }
  | { type: "ADD_MESSAGE"; payload: Message }
  | { type: "SET_INPUT"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "TOGGLE_AUTO_MODE" }
  | { type: "RESET" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "SET_SCENARIO":
      return { ...state, scenario: action.payload };
    case "ADD_MESSAGE":
      return { ...state, messages: [...state.messages, action.payload] };
    case "SET_INPUT":
      return { ...state, input: action.payload };
    case "SET_LOADING":
      return { ...state, isLoading: action.payload };
    case "TOGGLE_AUTO_MODE":
      return { ...state, isAutoMode: !state.isAutoMode };
    case "RESET":
      return {
        messages: [],
        input: "",
        isLoading: false,
        isAutoMode: false,
        scenario: state.scenario,
      };
    default:
      return state;
  }
}

// 시나리오 예제 - 실제로는 데이터베이스에서 가져와야 합니다
const SCENARIOS: Record<string, string> = {
  "1": `You are a friendly barista at a coffee shop. You are helpful, warm, and knowledgeable about coffee. The customer is ordering their drink.`,
  "2": `You are a hotel receptionist. You are professional, courteous, and helpful. A guest is checking in.`,
  "3": `You are a restaurant server. You are attentive, friendly, and knowledgeable about the menu. A customer is ordering food.`,
};

export default function RolePlayPage() {
  const params = useParams();
  const scenarioId = params.id as string;
  
  const [state, dispatch] = useReducer(reducer, {
    messages: [],
    input: "",
    isLoading: false,
    isAutoMode: false,
    scenario: null,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const autoModeTimeoutRef = useRef<NodeJS.Timeout>();

  // 시나리오 로드
  useEffect(() => {
    const scenario = SCENARIOS[scenarioId];
    if (scenario) {
      dispatch({ type: "SET_SCENARIO", payload: scenario });
      // 첫 메시지 추가
      dispatch({
        type: "ADD_MESSAGE",
        payload: {
          role: "model",
          content: "Hello! I'm ready to help you. How can I assist you today?",
          timestamp: Date.now(),
        },
      });
    }
  }, [scenarioId]);

  // 메시지 스크롤
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.messages]);

  // 자동 모드
  useEffect(() => {
    if (state.isAutoMode && !state.isLoading && state.scenario) {
      autoModeTimeoutRef.current = setTimeout(() => {
        const lastMessage = state.messages[state.messages.length - 1];
        if (lastMessage?.role === "model") {
          handleAutoUserResponse();
        } else {
          handleSendMessage("", true);
        }
      }, 2000);
    }

    return () => {
      if (autoModeTimeoutRef.current) {
        clearTimeout(autoModeTimeoutRef.current);
      }
    };
  }, [state.messages, state.isAutoMode, state.isLoading]);

  const handleAutoUserResponse = async () => {
    if (!state.scenario) return;

    dispatch({ type: "SET_LOADING", payload: true });

    try {
      const userPrompt = `${state.scenario}

Now you are the CUSTOMER/USER in this scenario. Based on the conversation, provide a natural, concise response (1-2 sentences) that continues the dialogue appropriately.`;

      const history = state.messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

      const result = await continueConversation({
        scenarioPrompt: userPrompt,
        history,
        role: "user",
      });

      dispatch({
        type: "ADD_MESSAGE",
        payload: {
          role: "user",
          content: result.response,
          timestamp: Date.now(),
        },
      });
    } catch (error) {
      console.error("Error generating auto user response:", error);
    } finally {
      dispatch({ type: "SET_LOADING", payload: false });
    }
  };

  const handleSendMessage = async (manualInput?: string, isAuto = false) => {
    const messageText = manualInput !== undefined ? manualInput : state.input.trim();
    
    if (!isAuto && !messageText) return;
    if (!state.scenario) return;

    // 수동 입력 메시지 추가
    if (!isAuto && messageText) {
      dispatch({
        type: "ADD_MESSAGE",
        payload: {
          role: "user",
          content: messageText,
          timestamp: Date.now(),
        },
      });
      dispatch({ type: "SET_INPUT", payload: "" });
    }

    dispatch({ type: "SET_LOADING", payload: true });

    try {
      const history = isAuto 
        ? state.messages.map((msg) => ({ role: msg.role, content: msg.content }))
        : [...state.messages, { role: "user" as const, content: messageText }].map((msg) => ({
            role: msg.role,
            content: msg.content,
          }));

      const result = await continueConversation({
        scenarioPrompt: state.scenario,
        history,
        role: "model",
      });

      dispatch({
        type: "ADD_MESSAGE",
        payload: {
          role: "model",
          content: result.response,
          timestamp: Date.now(),
        },
      });
    } catch (error) {
      console.error("Error generating response:", error);
      dispatch({
        type: "ADD_MESSAGE",
        payload: {
          role: "model",
          content: "I apologize, but I'm having trouble responding. Please try again.",
          timestamp: Date.now(),
        },
      });
    } finally {
      dispatch({ type: "SET_LOADING", payload: false });
    }
  };

  return (
    <div className="container max-w-4xl mx-auto p-4">
      <Card>
        <CardHeader>
          <CardTitle>Role Play Conversation</CardTitle>
          <div className="flex gap-2">
            <Button
              variant={state.isAutoMode ? "destructive" : "outline"}
              onClick={() => dispatch({ type: "TOGGLE_AUTO_MODE" })}
            >
              {state.isAutoMode ? "Stop Auto Mode" : "Start Auto Mode"}
            </Button>
            <Button variant="outline" onClick={() => dispatch({ type: "RESET" })}>
              Reset
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 mb-4 h-[500px] overflow-y-auto p-4 border rounded-lg">
            {state.messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] p-3 rounded-lg ${
                    message.role === "user"
                      ? "bg-blue-500 text-white"
                      : "bg-gray-200 text-gray-900"
                  }`}
                >
                  <p className="text-sm font-semibold mb-1">
                    {message.role === "user" ? "You" : "AI"}
                  </p>
                  <p>{message.content}</p>
                </div>
              </div>
            ))}
            {state.isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-200 text-gray-900 p-3 rounded-lg">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {!state.isAutoMode && (
            <div className="flex gap-2">
              <Input
                value={state.input}
                onChange={(e) =>
                  dispatch({ type: "SET_INPUT", payload: e.target.value })
                }
                onKeyPress={(e) => {
                  if (e.key === "Enter" && !state.isLoading) {
                    handleSendMessage();
                  }
                }}
                placeholder="Type your message..."
                disabled={state.isLoading}
              />
              <Button
                onClick={() => handleSendMessage()}
                disabled={state.isLoading || !state.input.trim()}
              >
                {state.isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Send"
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}