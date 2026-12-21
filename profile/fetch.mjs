import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const OUT_DIR = path.join(ROOT, 'profile', 'data');
const OUT_PATH = path.join(OUT_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const USER_QUERY = `
  query ProfileData($login: String!) {
    user(login: $login) {
      login
      name
      followers { totalCount }
      repositories(
        ownerAffiliations: OWNER
        privacy: PUBLIC
        isFork: false
        first: 100
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
      pullRequests(first: 1) { totalCount }
      issues(first: 1) { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN não definido. Pulando busca na API GraphQL do GitHub (renderização usará dados de exemplo).');
    return;
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;
  if (!login) {
    throw new Error('Campo "username" ausente em profile/config.json.');
  }

  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${login}-profile-cards`,
    },
    body: JSON.stringify({
      query: USER_QUERY,
      variables: { login },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL retornou HTTP ${response.status}: ${body.slice(0, 300)}`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(`Erros na consulta GraphQL: ${json.errors.map((e) => e.message).join('; ')}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`Usuário "${login}" não encontrado na API GraphQL do GitHub.`);
  }

  const repos = user.repositories?.nodes ?? [];
  const stars = repos.reduce((sum, repo) => sum + (repo.stargazerCount ?? 0), 0);

  const langTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      langTotals.set(name, (langTotals.get(name) ?? 0) + (edge.size ?? 0));
    }
  }

  const languages = [...langTotals.entries()]
    .map(([name, size]) => ({ name, size }))
    .sort((a, b) => b.size - a.size);

  const cc = user.contributionsCollection;
  const calendar = cc?.contributionCalendar ?? { totalContributions: 0, weeks: [] };
  const days = calendar.weeks.flatMap((w) => w.contributionDays ?? []);

  const payload = {
    fetchedAt: new Date().toISOString(),
    sample: false,
    user: {
      login: user.login,
      name: user.name ?? login,
      followers: user.followers?.totalCount ?? 0,
    },
    stats: {
      commits: (cc?.totalCommitContributions ?? 0) + (cc?.restrictedContributionsCount ?? 0),
      prs: user.pullRequests?.totalCount ?? cc?.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? cc?.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories?.totalCount ?? repos.length,
    },
    totalContributions: calendar.totalContributions ?? days.reduce((s, d) => s + d.contributionCount, 0),
    languages,
    calendar: {
      totalContributions: calendar.totalContributions ?? 0,
      weeks: calendar.weeks ?? [],
    },
  };

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(OUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Dados públicos de @${login} salvos em profile/data/github.json (${days.length} dias, ${languages.length} linguagens).`);
}

main().catch((err) => {
  console.error('Erro em profile/fetch.mjs:', err.message);
  process.exitCode = 1;
});
