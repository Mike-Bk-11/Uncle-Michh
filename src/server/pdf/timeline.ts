import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
  Font,
} from "@react-pdf/renderer";
import React from "react";
import type { Capsule, Memory, MemoryAsset, MediaAsset } from "@prisma/client";

type Input = Capsule & {
  memories: (Memory & {
    assets: (MemoryAsset & { asset: MediaAsset })[];
  })[];
};

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 11, fontFamily: "Helvetica" },
  title: { fontSize: 22, marginBottom: 4 },
  subtitle: { fontSize: 12, marginBottom: 16, color: "#555" },
  yearHeader: { fontSize: 16, marginTop: 16, marginBottom: 6 },
  memory: { marginBottom: 12 },
  memoryTitle: { fontSize: 13, marginBottom: 2 },
  memoryDate: { color: "#777", marginBottom: 4 },
  body: { lineHeight: 1.4 },
});

export async function renderTimelinePdf(capsule: Input): Promise<Buffer> {
  const byYear = new Map<number, Input["memories"]>();
  for (const m of capsule.memories) {
    const y = m.occurredOn.getUTCFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(m);
  }
  const years = [...byYear.keys()].sort((a, b) => a - b);

  const doc = React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      React.createElement(Text, { style: styles.title }, `For ${capsule.childName}`),
      React.createElement(
        Text,
        { style: styles.subtitle },
        `Born ${capsule.dob.toISOString().slice(0, 10)}`,
      ),
      ...years.flatMap((y) => [
        React.createElement(Text, { style: styles.yearHeader, key: `y${y}` }, String(y)),
        ...byYear.get(y)!.map((m) =>
          React.createElement(
            View,
            { style: styles.memory, key: m.id, wrap: false },
            React.createElement(Text, { style: styles.memoryTitle }, m.title),
            React.createElement(
              Text,
              { style: styles.memoryDate },
              m.occurredOn.toISOString().slice(0, 10),
            ),
            React.createElement(Text, { style: styles.body }, m.bodyMd),
          ),
        ),
      ]),
    ),
  );

  return await renderToBuffer(doc);
}

// Avoid Font module trying to fetch remote fonts at runtime.
void Font;
