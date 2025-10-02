# Gemini API 버전 및 연결 방식 요약

이 문서는 현재 프로젝트에서 사용 중인 Google Gemini API의 버전과 시스템에 연결된 방식에 대해 설명합니다.

## 1. 사용 라이브러리 및 버전

우리 프로젝트는 Genkit 프레임워크를 통해 Gemini API를 사용하고 있으며, 핵심 라이브러리 버전은 다음과 같습니다.

- **`@genkit-ai/google-genai`: `^1.20.0`**
- **`genkit`: `^1.20.0`**

이 버전들은 `package.json` 파일에서 확인할 수 있으며, 프로젝트의 모든 AI 기능이 이 버전을 기반으로 동작합니다.

## 2. 핵심 연결 설정 (`src/ai/genkit.ts`)

모든 AI 기능의 출발점은 `src/ai/genkit.ts` 파일입니다. 이 파일의 역할은 다음과 같습니다.

- **Genkit 초기화**: `genkit()` 함수를 호출하여 AI 기능을 관리할 중앙 인스턴스를 생성합니다.
- **플러그인 등록**: `googleAI()` 플러그인을 등록하고, 여기에 API 키를 전달하여 Google의 AI 서비스와 연결합니다.

```typescript
// src/ai/genkit.ts

import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: "AIzaSyB_kI-dLoyO3gVRDVQ16tiTqBc3fY4_OcU" // API 키를 사용하여 연결
    }),
  ],
});
```

## 3. AI 기능(Flow) 구현 방식

'쓰기 평가', '질문 설명 생성' 등 각각의 AI 기능은 `src/ai/flows/` 폴더 내의 개별 파일에서 `flow` 단위로 구현됩니다.

AI 모델을 호출하는 방식은 다음과 같습니다.

1.  **`googleAI` import**: 각 `flow` 파일 상단에서 `googleAI` 객체를 `@genkit-ai/google-genai`로부터 가져옵니다.
2.  **모델 지정**: `ai.definePrompt()` 함수 내에서 `model` 속성을 사용하여, `googleAI.model('모델이름')` 형식으로 원하는 Gemini 모델을 지정합니다.

```typescript
// 예시: src/ai/flows/generate-writing-assessment-flow.ts

import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai'; // 1. googleAI import
// ... other imports

const generateWritingAssessmentPrompt = ai.definePrompt({
  name: 'generateWritingAssessmentPrompt',
  // ... input/output schema
  prompt: `...`, // AI에게 보낼 프롬프트
  model: googleAI.model('gemini-2.5-flash'), // 2. 사용할 모델 지정
});

// ... flow 정의
```

### 현재 사용 중인 모델

- **쓰기 평가**: `gemini-2.5-flash`
- **설명 생성**: `gemini-2.5-flash`

이처럼 모델을 명시적으로 지정함으로써, 각 기능의 요구사항에 맞는 최적의 모델을 유연하게 사용할 수 있습니다. 새로운 AI 기능을 추가하거나 모델을 변경하고 싶을 경우, 해당 `flow` 파일의 `model` 지정 부분만 수정하면 됩니다.
