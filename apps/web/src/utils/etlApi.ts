const PRODUCTION_API_URL = "https://podsadministrator.onrender.com";

export const ETL_API_URL = import.meta.env.DEV
  ? (import.meta.env.VITE_ETL_API_URL || "http://localhost:3001").replace(
      /\/+$/,
      "",
    )
  : (import.meta.env.VITE_ETL_API_URL || PRODUCTION_API_URL).replace(
      /\/+$/,
      "",
    );
