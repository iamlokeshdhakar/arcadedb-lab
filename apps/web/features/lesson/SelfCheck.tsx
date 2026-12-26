"use client";

import { useId, useState } from "react";
import { OutlineButton } from "@/components/ui/Actions";
import { Icon } from "@/components/ui/Icon";
import { RichText } from "@/components/ui/Text";
import type { LessonRecord } from "@lab/content-schema";
import styles from "./Lesson.module.css";

type Question = LessonRecord["selfCheck"][number];

export function SelfCheck({ questions }: { questions: Question[] }) {
  return (
    <ol className={styles.questions}>
      {questions.map((question) => (
        <li key={question.question}>
          <QuestionForm question={question} />
        </li>
      ))}
    </ol>
  );
}

function QuestionForm({ question }: { question: Question }) {
  const name = useId();
  const [chosen, setChosen] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const answer = chosen === null ? undefined : question.options[chosen];
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setChecked(chosen !== null);
      }}
    >
      <fieldset className={styles.question}>
        <legend>
          <RichText>{question.question}</RichText>
        </legend>
        {question.options.map((option, index) => (
          <label key={option.text}>
            <input
              type="radio"
              name={name}
              checked={chosen === index}
              onChange={() => {
                setChosen(index);
                setChecked(false);
              }}
            />
            <span>
              <RichText>{option.text}</RichText>
            </span>
          </label>
        ))}
      </fieldset>
      <OutlineButton type="submit" disabled={chosen === null}>
        Check the answer
      </OutlineButton>
      <div role="status">
        {checked && answer ? (
          <p className={styles.answer} data-tone={answer.correct ? "leaf" : "coral"}>
            <Icon name={answer.correct ? "check" : "close"} size={18} />
            <span>
              <strong>{answer.correct ? "That’s right." : "Not quite."}</strong>{" "}
              <RichText>{answer.explanation}</RichText>
            </span>
          </p>
        ) : null}
      </div>
    </form>
  );
}
