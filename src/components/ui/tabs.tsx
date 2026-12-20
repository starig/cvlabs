import * as TabsPrimitive from '@radix-ui/react-tabs'
import type { ComponentProps } from 'react'

export const Tabs = TabsPrimitive.Root
export function TabsList(props: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List data-slot="tabs-list" className="flex flex-wrap gap-2 mb-3" {...props} />
}
export function TabsTrigger(props: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className="focus-visible:ring-2 disabled:pointer-events-none data-[state=active]:border-violet-200"
      {...props}
    />
  )
}
export function TabsContent(props: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className="flex-1" {...props} />
}
