import { View } from "react-native";
import type { DashboardSnapshot } from "../shared/contract";
import type { Async } from "./data";
import { Gate } from "./gate";
import { formatBytes } from "./format";
import { space, useKit, Txt } from "./kit";
import { Badge, Card, Dot, Grid, Note, SectionTitle } from "./primitives";

export function LocalSection({ dash }: { dash: Async<DashboardSnapshot> }) {
  const k = useKit();
  const s = dash.data?.ollama;
  return (
    <View style={{ gap: space[3] }}>
      <SectionTitle>Local</SectionTitle>
      <Grid>
        <Card
          title="Ollama"
          trailing={s?.state === "ok" && s.version ? <Badge label={"v" + s.version} tone="neutral" /> : undefined}
        >
          <Gate
            source={dash}
            pick={s}
            lines={2}
            messages={{ offline: "Ollama is not running on localhost:11434." }}
          >
            {(s?.models ?? []).length === 0 ? (
              <Note icon="Info">Ollama is running and has no models pulled.</Note>
            ) : (
              <View style={{ gap: space[2] }}>
                {(s?.models ?? []).map((m) => {
                  const loaded = (s?.running ?? []).includes(m.name);
                  return (
                    <View key={m.name} style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                      <Dot color={loaded ? k.success : k.raised} />
                      <View style={{ flex: 1 }}>
                        <Txt size="base" numberOfLines={1}>
                          {m.name}
                        </Txt>
                      </View>
                      {loaded ? <Badge label="loaded" tone="ok" /> : null}
                      <View style={{ minWidth: 56, alignItems: "flex-end" }}>
                        <Txt size="sm" num color={k.muted}>
                          {formatBytes(m.sizeBytes)}
                        </Txt>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </Gate>
        </Card>
      </Grid>
    </View>
  );
}
