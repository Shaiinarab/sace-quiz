// Single loader of the content files for Node (tests, scripts, Worker).
// The browser gets the same object as /content/bank.json built by scripts/build-web.mjs.
import config from '../content/config.json' with { type: 'json' };
import domains from '../content/domains.json' with { type: 'json' };
import interestItems from '../content/interest-items.json' with { type: 'json' };
import core from '../content/items/core.json' with { type: 'json' };
import design from '../content/items/design.json' with { type: 'json' };
import algo from '../content/items/algo.json' with { type: 'json' };
import dataAi from '../content/items/data_ai.json' with { type: 'json' };
import systems from '../content/items/systems.json' with { type: 'json' };
import security from '../content/items/security.json' with { type: 'json' };
import embedded from '../content/items/embedded.json' with { type: 'json' };
import research from '../content/items/research.json' with { type: 'json' };

const items = [
  ...core,
  ...design,
  ...algo,
  ...dataAi,
  ...systems,
  ...security,
  ...embedded,
  ...research,
];

export default { config, domains, interestItems, items };
