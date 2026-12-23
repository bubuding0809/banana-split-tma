import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";

export default function Example() {
  return (
    <Tabs defaultValue="balances">
      <TabsList className="mx-4" aria-label="Group">
        <TabsTrigger value="balances">Balances</TabsTrigger>
        <TabsTrigger value="transactions">Transactions</TabsTrigger>
      </TabsList>
      <TabsContent value="balances" className="p-8">
        You owe nothing
      </TabsContent>
      <TabsContent value="transactions" className="p-8">
        12 this month
      </TabsContent>
    </Tabs>
  );
}
