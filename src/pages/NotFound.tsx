import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <div className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-3xl bg-brand-50 text-4xl dark:bg-brand-900/40">🧭</div>
        <h1 className="font-display text-4xl font-extrabold">404</h1>
        <p className="mt-2 text-lg font-bold text-muted">الصفحة غير موجودة</p>
        <Link to="/" className="btn-primary mt-6">العودة للرئيسية</Link>
      </div>
    </div>
  );
}
