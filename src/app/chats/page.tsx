import Icon from "@/components/ui/Icon";

/** Right-hand side before a chat is opened. The list itself lives in layout.tsx. */
export default function NoChatOpen() {
  return (
    <div className="grid h-full place-items-center bg-page p-6 text-center">
      <div>
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-clay">
          <Icon name="chat" size={28} />
        </span>
        <p className="mt-4 text-lg font-semibold">Choose a chat</p>
        <p className="mt-1 text-sm text-stone-700">Agree on the price, the dates and where to meet.</p>
      </div>
    </div>
  );
}
