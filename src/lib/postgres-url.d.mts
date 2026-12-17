export type PostgresSsl = false | { rejectUnauthorized: boolean };

export function postgresSsl(connectionString: string): PostgresSsl | undefined;

export function connectionConfig(connectionString: string): {
  connectionString: string;
  ssl?: PostgresSsl;
};
