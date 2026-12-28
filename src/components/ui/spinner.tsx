import { cn } from "@/lib/utils"

// Differs from stock: the logo's mark, with light passing between its two
// halves. It never flips, because the flip belongs to the reveal.
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg data-slot="spinner" role="status" aria-label="Loading" viewBox="0 0 512 512" fill="currentColor" className={cn("size-4", className)} {...props}>
      <path className="animate-loader" d="M64 32H160L256 192 352 32H448V224H352V128L312 224H200L160 128V224H64Z" />
      <path className="animate-loader [animation-delay:-600ms]" d="M64 256H160V288H352V256H448V320A64 64 0 0 1 384 384H160V480H64Z" />
    </svg>
  )
}

export { Spinner }
