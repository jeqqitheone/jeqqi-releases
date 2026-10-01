/** @jsxImportSource https://esm.sh/react@18.2.0 */

import { useState } from "https://esm.sh/react@18.2.0";
import { createRoot } from "https://esm.sh/react-dom@18.2.0/client";
import { Button } from "./components/Button.tsx";
import { Card, CardHeader } from "./components/Card.tsx";
import { Link } from "./components/Link.tsx";
import { Notification } from "./components/Notification.tsx";
import { Badge, Container, Input, Label, Tabs } from "./components/ui/index.ts";

function App() {
  const [activeTab, setActiveTab] = useState("overview");
  const [inputValue, setInputValue] = useState("");
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "info" | "warning";
  } | null>(null);

  return (
    <Container size="md" className="py-8">
      <h1 className="text-4xl font-bold mb-2">Starter Template</h1>
      <p className="text-gray-500 mb-6">
        A demo of the component library. Built with{" "}
        <Link href="https://twind.dev">Twind</Link> and React.
      </p>

      {/* Tabs */}
      <Tabs
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "forms", label: "Forms" },
          { id: "data", label: "Data" },
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      <div className="mt-4">
        {activeTab === "overview" && (
          <>
            <Card>
              <CardHeader>Buttons</CardHeader>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setNotification({ message: "Action completed!", type: "success" })} variant="primary">Primary</Button>
                <Button onClick={() => setNotification({ message: "Here's some info.", type: "info" })} variant="info">Info</Button>
                <Button onClick={() => setNotification({ message: "Be careful!", type: "warning" })} variant="warning">Warning</Button>
                <Button onClick={() => {}} variant="secondary">Secondary</Button>
                <Button onClick={() => {}} variant="purple">Purple</Button>
                <Button onClick={() => {}} variant="danger">Danger</Button>
                <Button onClick={() => {}} variant="neutral">Neutral</Button>
              </div>
            </Card>

            <Card>
              <CardHeader>Badges</CardHeader>
              <div className="flex flex-wrap gap-4 items-center">
                <Badge color="green" variant="dot" />
                <Badge color="blue" variant="dot" />
                <Badge color="red" variant="dot" />
                <Badge color="yellow" variant="dot" />
                <Badge color="purple" variant="dot" />
                <Badge color="gray" variant="dot" />
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <Badge color="green" variant="label">Active</Badge>
                <Badge color="blue" variant="label">Info</Badge>
                <Badge color="red" variant="label">Error</Badge>
                <Badge color="yellow" variant="label">Warning</Badge>
                <Badge color="purple" variant="label">New</Badge>
                <Badge color="gray" variant="label">Archived</Badge>
              </div>
            </Card>

            <Card>
              <CardHeader>Pill Tabs</CardHeader>
              <Tabs
                tabs={[
                  { id: "all", label: "All" },
                  { id: "active", label: "Active" },
                  { id: "done", label: "Done" },
                ]}
                activeTab="all"
                onTabChange={() => {}}
                variant="pill"
              />
            </Card>
          </>
        )}

        {activeTab === "forms" && (
          <Card>
            <CardHeader>Form Elements</CardHeader>
            <div className="space-y-4">
              <div>
                <Label hint="Enter your full name">Name</Label>
                <Input
                  value={inputValue}
                  onChange={setInputValue}
                  placeholder="Jane Doe"
                />
              </div>
              <div>
                <Label>Small Input</Label>
                <Input
                  value=""
                  onChange={() => {}}
                  placeholder="Compact"
                  size="sm"
                />
              </div>
              <Button onClick={() => setNotification({ message: "Form submitted!", type: "success" })}>
                Submit
              </Button>
            </div>
          </Card>
        )}

        {activeTab === "data" && (
          <Card>
            <CardHeader>Links</CardHeader>
            <p className="text-sm text-gray-600">
              Check out <Link href="https://deno.land">Deno</Link> and{" "}
              <Link href="https://hono.dev">Hono</Link> to build your backend.
            </p>
          </Card>
        )}
      </div>

      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
    </Container>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<App />);
