// App
import { runInTerminal } from '../modules/billing/billing-command.js';
import { runFreeMonthCommand } from '../modules/billing/free-month.command.js';

/*
  Free months given by hand to a page that never paid, from a terminal:

    node dist/scripts/free-month.js give <--email <EMAIL> | --slug <SLUG>> [--months <N>]

  run in the api container, where the database and the variables are — `help` says the rest.
*/

await runInTerminal((db, io) => runFreeMonthCommand(process.argv.slice(2), db, io));
