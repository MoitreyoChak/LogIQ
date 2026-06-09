import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Plus, LayoutTemplate, BarChart2 } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

const data = [
  { name: 'Mon', errors: 400, warnings: 240, info: 2400 },
  { name: 'Tue', errors: 300, warnings: 139, info: 2210 },
  { name: 'Wed', errors: 200, warnings: 980, info: 2290 },
  { name: 'Thu', errors: 278, warnings: 390, info: 2000 },
  { name: 'Fri', errors: 189, warnings: 480, info: 2181 },
  { name: 'Sat', errors: 239, warnings: 380, info: 2500 },
  { name: 'Sun', errors: 349, warnings: 430, info: 2100 },
];

export function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-[32px] font-serif font-normal text-text-primary tracking-[-0.5px]">Analytics</h1>
          <p className="text-[14px] text-text-secondary">Build queries and visualize your telemetry data.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" className="gap-2 font-semibold">
            <LayoutTemplate className="h-4 w-4" /> Templates
          </Button>
          <Button className="gap-2">
            <Plus className="h-4 w-4" /> New Dashboard
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-serif font-normal text-[20px] tracking-[-0.3px] text-text-primary flex items-center gap-2">
              <BarChart2 className="h-5 w-5 text-primary" />
              Log Volumes by Level
            </CardTitle>
            <CardDescription>Distribution of log severities over the last 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                  />
                  <Bar dataKey="errors" stackId="a" fill="hsl(var(--destructive))" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="warnings" stackId="a" fill="hsl(var(--chart-4))" />
                  <Bar dataKey="info" stackId="a" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Placeholder for more charts or query builder */}
        <Card className="border-dashed bg-muted/20 flex items-center justify-center min-h-[400px]">
          <div className="text-center space-y-4">
            <div className="bg-muted h-12 w-12 rounded-full flex items-center justify-center mx-auto">
              <Plus className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-lg font-medium">Add Visualization</h3>
              <p className="text-sm text-muted-foreground max-w-[250px] mx-auto mt-1">
                Query your metrics, logs, or traces to build a new chart.
              </p>
            </div>
            <Button variant="outline" className="mt-4">Build Query</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
