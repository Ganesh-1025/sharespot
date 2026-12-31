/**
 * Razorpay checkout in test mode, for the delivery demo. Needs only the public test key id.
 * Without a server-made order Razorpay never captures a payment, and live keys are refused here,
 * so no real money can move. Real payments would need an order and a signature check on a server.
 */
const KEY = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";
export const canPayOnline = KEY.startsWith("rzp_test_");

type Checkout = { open: () => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => Checkout;
  }
}

function loadScript() {
  return new Promise<boolean>((done) => {
    if (window.Razorpay) return done(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => done(true);
    s.onerror = () => done(false);
    document.body.append(s);
  });
}

/** Opens the payment window. Gives back an error message, or null once the test payment went through. */
export async function payOnline(rupees: number, description: string): Promise<string | null> {
  if (!canPayOnline) return "Online payment is not set up.";
  if (!(await loadScript()) || !window.Razorpay) return "Could not open the payment window. Check your internet and try again.";
  const Razorpay = window.Razorpay;
  return new Promise((done) =>
    new Razorpay({
      key: KEY,
      amount: rupees * 100, // paise
      currency: "INR",
      name: "ShareSpot",
      description,
      theme: { color: "#1f1e1d" },
      handler: () => done(null),
      modal: { ondismiss: () => done("Payment was not finished. Try again or pay cash.") },
    }).open()
  );
}
