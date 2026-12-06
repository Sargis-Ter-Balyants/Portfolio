type Environment = Readonly<Record<string, string | undefined>>;

export function deploymentStage(env: Environment = process.env) {
  return env.VERCEL_ENV || env.PORTFOLIO_ENV || "local";
}

export function siteOrigin(value = process.env.SITE_URL) {
  try {
    const url = new URL(value || "");
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    )
      return url.origin;
  } catch {
    return undefined;
  }
}

export function indexableSite(env: Environment = process.env) {
  return (
    deploymentStage(env) !== "preview" && Boolean(siteOrigin(env.SITE_URL))
  );
}

export function invalidEnvironment(env: Environment = process.env) {
  const issues = new Set<string>();
  const stage = deploymentStage(env);
  if (!["local", "development", "preview", "production"].includes(stage))
    issues.add("PORTFOLIO_ENV");
  const hosted = stage === "production" || stage === "preview";
  const origin = siteOrigin(env.SITE_URL);
  if ((env.SITE_URL && !origin) || (hosted && !origin?.startsWith("https://")))
    issues.add("SITE_URL");
  if (hosted || env.MONGODB_URI) {
    if (!/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URI || ""))
      issues.add("MONGODB_URI");
  }
  if (
    hosted ||
    [env.GITHUB_ID, env.GITHUB_SECRET, env.ADMIN_GITHUB_ID].some(Boolean)
  ) {
    if (!env.GITHUB_ID?.trim()) issues.add("GITHUB_ID");
    if (!env.GITHUB_SECRET?.trim()) issues.add("GITHUB_SECRET");
    if (!/^[1-9]\d*$/.test(env.ADMIN_GITHUB_ID || ""))
      issues.add("ADMIN_GITHUB_ID");
  }
  if (
    (env.MEDIA_DRIVER && !["local", "s3"].includes(env.MEDIA_DRIVER)) ||
    (hosted && env.MEDIA_DRIVER !== "s3")
  ) {
    issues.add("MEDIA_DRIVER");
  }
  if (env.MEDIA_DRIVER === "s3") {
    for (const key of ["AWS_REGION", "S3_BUCKET"] as const)
      if (!env[key]?.trim()) issues.add(key);
    if (Boolean(env.AWS_ACCESS_KEY_ID) !== Boolean(env.AWS_SECRET_ACCESS_KEY))
      issues.add("AWS credential pair");
    if (env.S3_ENDPOINT) {
      const endpoint = siteOrigin(env.S3_ENDPOINT);
      if (!endpoint || (hosted && !endpoint.startsWith("https://")))
        issues.add("S3_ENDPOINT");
    }
  }
  if (
    [
      env.SMTP_HOST,
      env.SMTP_USER,
      env.SMTP_PASSWORD,
      env.SMTP_FROM,
      env.CONTACT_RECIPIENT,
    ].some(Boolean)
  ) {
    if (!env.SMTP_HOST?.trim()) issues.add("SMTP_HOST");
    if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(env.SMTP_FROM || ""))
      issues.add("SMTP_FROM");
    if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(env.CONTACT_RECIPIENT || ""))
      issues.add("CONTACT_RECIPIENT");
    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD))
      issues.add("SMTP credential pair");
    if (env.SMTP_PORT && !["465", "587", "2525"].includes(env.SMTP_PORT))
      issues.add("SMTP_PORT");
  }
  if (
    env.TRUSTED_CLIENT_IP_HEADER &&
    !/^[a-z0-9-]+$/i.test(env.TRUSTED_CLIENT_IP_HEADER)
  ) {
    issues.add("TRUSTED_CLIENT_IP_HEADER");
  }
  return [...issues];
}
