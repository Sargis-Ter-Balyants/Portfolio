import {
  blank,
  sections,
  type ProfileInput,
  type SettingsInput,
} from "./content";

export const pair = (en: string, am = "") => ({ en, am });
export const defaultProfile: ProfileInput = {
  name: pair("Sargis Ter-Balyants", "Սարգիս Տեր-Բալյանց"),
  title: pair("Senior Full-Stack Engineer", "Ավագ ֆուլսթեք ինժեներ"),
  headline: pair(
    "Full-stack engineering for complex products.",
    "Ֆուլսթեք ինժեներիա բարդ պրոդուկտների համար։",
  ),
  intro: pair(
    "I build SaaS products and analytics platforms. I design interfaces, APIs, and data models, and take features from planning through release.",
    "Մշակում եմ SaaS պրոդուկտներ և վերլուծական հարթակներ։ Նախագծում եմ միջերեսներ, API-ներ և տվյալների մոդելներ՝ գործառույթները հասցնելով պլանավորումից մինչև թողարկում։",
  ),
  biography: pair(
    "I’m a software engineer based in Yerevan. My work spans internal analytics, enterprise tools, and customer-facing products. Outside of work, I build small games and browser experiments to explore how things work.",
    "Ծրագրային ապահովման ինժեներ եմ Երևանից։ Աշխատել եմ ներքին վերլուծական համակարգերի, ընկերությունների գործիքների և հաճախորդների համար նախատեսված արտադրանքների վրա։ Աշխատանքից դուրս ստեղծում եմ փոքր խաղեր և դիտարկիչում աշխատող փորձարարական նախագծեր։",
  ),
  location: pair("Yerevan, Armenia", "Երևան, Հայաստան"),
  availability: blank(),
  cta: pair(
    "Get in touch about engineering roles, consulting, or a project we could build together.",
    "Գրեք ինձ աշխատանքի, խորհրդատվության կամ համատեղ նախագծի մասին։",
  ),
  publicEmail: "",
  photo: "",
  cv: "",
  social: [
    {
      label: pair("GitHub"),
      kind: "website",
      url: "https://github.com/Sargis-Ter-Balyants",
    },
    {
      label: pair("LinkedIn"),
      kind: "website",
      url: "https://www.linkedin.com/in/sargis-ter-balyants-senior-full-stack-engineer/",
    },
  ],
};
export const defaultSettings: SettingsInput = {
  siteName: defaultProfile.name,
  defaultLocale: "en",
  defaultTheme: "dark",
  seo: { title: defaultProfile.title, description: defaultProfile.intro },
  og: "",
  sections: [...sections],
  contactEnabled: true,
  analytics: "disabled",
};

// Professional entries and skills come from the owner's Resume.pdf.
export const experienceSeed = [
  {
    company: "Uber Technologies",
    role: pair("Software Engineer", "Ծրագրային ապահովման ինժեներ"),
    start: "2024-06",
    end: "2026-07",
    description: pair(
      "Built internal analytics dashboards for business performance monitoring and integrated them with REST APIs.",
      "Մշակել եմ բիզնեսի ցուցանիշներին հետևելու ներքին վահանակներ և դրանք ինտեգրել REST API-ներին։",
    ),
    responsibilities: pair(
      "Implemented analytics data flows and shared React components, wrote Jest tests, and reviewed engineering changes.",
    ),
    achievements: pair(
      "Improved performance, stability, and maintainability across parts of the product.",
    ),
    tech: ["React", "TypeScript", "REST APIs", "Jest"],
  },
  {
    company: "Xplode LLC",
    role: pair("Full-Stack Engineer", "Ֆուլսթեք ինժեներ"),
    start: "2023-05",
    end: "2024-10",
    description: pair(
      "Built SaaS applications, admin dashboards, and customer workflows for startup clients.",
      "Ստարտափների համար մշակել եմ SaaS հավելվածներ, կառավարման վահանակներ և հաճախորդների աշխատանքային հոսքեր։",
    ),
    responsibilities: pair(
      "Designed REST endpoints and MongoDB models, implemented purchases and search, and integrated third-party services.",
    ),
    achievements: blank(),
    tech: ["React", "Next.js", "TypeScript", "Node.js", "NestJS", "MongoDB"],
  },
  {
    company: "Loy And Hutz",
    role: pair(
      "Full-Stack Software Engineer",
      "Ֆուլսթեք ծրագրային ապահովման ինժեներ",
    ),
    start: "2022-09",
    end: "2023-04",
    description: pair(
      "Developed production features and reusable libraries for an enterprise employee-management platform.",
      "Մշակել եմ գործառույթներ և բազմակի օգտագործման գրադարաններ աշխատակիցների կառավարման հարթակի համար։",
    ),
    responsibilities: pair(
      "Built React interfaces and used Redux for employee-management workflows.",
    ),
    achievements: blank(),
    tech: ["React", "TypeScript", "Redux"],
  },
  {
    company: "Direlli LLC",
    role: pair("Software Developer", "Ծրագրավորող"),
    start: "2020-06",
    end: "2022-09",
    description: pair(
      "Developed interactive web experiences, including real-time browser graphics for augmented reality.",
      "Մշակել եմ ինտերակտիվ վեբ հավելվածներ, այդ թվում՝ իրական ժամանակում աշխատող գրաֆիկա լրացված իրականության համար։",
    ),
    responsibilities: pair(
      "Connected interactive interfaces to application logic and APIs across JavaScript and Python projects.",
    ),
    achievements: blank(),
    tech: ["Vue.js", "React", "TypeScript", "Python", "WebGL", "Canvas"],
  },
  {
    company: "Way2Up",
    role: pair("Full-Stack Developer", "Ֆուլսթեք ծրագրավորող"),
    start: "2018-04",
    end: "2020-05",
    description: pair(
      "Developed and maintained an e-commerce platform across the storefront, backend, and database.",
      "Մշակել և սպասարկել եմ էլեկտրոնային առևտրի հարթակի միջերեսը, սերվերային մասը և տվյալների բազան։",
    ),
    responsibilities: pair(
      "Implemented business logic in PHP and Laravel, connected storefront features to MySQL, and reviewed junior developers’ code.",
    ),
    achievements: pair(
      "Improved backend performance and application responsiveness.",
    ),
    tech: ["JavaScript", "PHP", "Laravel", "MySQL", "Canvas"],
  },
  {
    company: "Global IT",
    role: pair("Software Developer", "Ծրագրավորող"),
    start: "2016-02",
    end: "2018-03",
    description: pair(
      "Built company websites and internal web applications, and taught frontend technologies in the company’s training program.",
      "Ստեղծել եմ ընկերությունների կայքեր և ներքին վեբ հավելվածներ, ինչպես նաև դասավանդել եմ վեբ տեխնոլոգիաներ։",
    ),
    responsibilities: blank(),
    achievements: blank(),
    tech: ["JavaScript", "jQuery", "HTML5", "CSS3"],
  },
];
export const skillsSeed = [
  {
    name: pair("Frontend engineering", "Միջերեսների մշակում"),
    skills: [
      "React",
      "Next.js",
      "TypeScript",
      "Vue.js",
      "Redux",
      "Tailwind CSS",
    ],
  },
  {
    name: pair("Backend engineering", "Սերվերային մշակում"),
    skills: [
      "Node.js",
      "NestJS",
      "Express.js",
      "Laravel",
      "Python",
      "REST APIs",
    ],
  },
  {
    name: pair("Databases", "Տվյալների բազաներ"),
    skills: ["PostgreSQL", "MongoDB", "MySQL", "SQLite", "Redis"],
  },
  {
    name: pair("Cloud and DevOps", "Ամպային տեխնոլոգիաներ և DevOps"),
    skills: ["AWS", "Docker", "CI/CD", "GitHub Actions"],
  },
  {
    name: pair("Architecture", "Ծրագրային ճարտարապետություն"),
    skills: [
      "Reusable component systems",
      "Data modeling",
      "Performance optimization",
    ],
  },
  {
    name: pair("AI integrations", "ԱԲ ինտեգրումներ"),
    skills: [
      "LLM integration",
      "AI agents",
      "Agentic workflows",
      "Prompt engineering",
    ],
  },
  {
    name: pair("Testing and quality", "Թեստավորում և որակ"),
    skills: ["Jest", "Unit testing", "Integration testing", "Code review"],
  },
];
