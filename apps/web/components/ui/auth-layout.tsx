interface AuthLayoutProps {
  title: string;
  children: React.ReactNode;
  error?: string | null;
}

export function AuthLayout({ title, children, error }: AuthLayoutProps) {
  return (
    <main style={{ maxWidth: 400, margin: "80px auto", padding: "0 16px" }}>
      <h1>{title}</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {children}
    </main>
  );
}
