# Invisibill Backend — Demo + Local Docker setup

This repository is a backend scaffold for the Invisibill subscription-tracking project. It includes a runnable demo using Docker + MySQL and a seed script to populate sample data.

Goals for this deliverable
- Provide a reproducible demo an instructor or interviewer can run quickly.
- Use a real MySQL instance (docker) and a seed script that hashes passwords correctly.
- Keep the project clean and ready to be extended to industry-level features (tests, CI, validation).

What's included in this change
- `db/schema.sql` — creates the `invisibill` database and tables (users, categories, subscriptions, payment_records, notifications).
- `db/seed.js` — Node seed script that waits for MySQL, hashes passwords (bcrypt), and inserts sample rows.
- `docker-compose.yml` — runs MySQL and the Node app (mounted for development).
- `Dockerfile` — builds the app image.
- `.dockerignore` — ignore node_modules and env.
- `package.json` updated with `npm run seed`.

Quick start (Windows PowerShell)

1) Build and start the services (MySQL + app):

```powershell
# from project root
docker-compose up --build -d
```

2) Wait a few seconds for the database to initialize (the MySQL image runs `db/schema.sql` on first start). Then run the seed script to insert sample data (this script will hash passwords):

```powershell
# run seed using the app container (recommended)
docker-compose exec app npm run seed

# or run it locally if you have Node and network access to the DB
# npm run seed
```

3) Open the app (API) in your browser or Postman:

```
GET http://localhost:3000/
```

Notes & troubleshooting
- Docker: make sure Docker Desktop is installed and running.
- Ports: MySQL is exposed on 3306, app on 3000. If 3306 is already in use you can temporarily stop local MySQL or change the mapped port in `docker-compose.yml`.
- DB credentials: docker-compose sets root/root as user/password for convenience in development. Don't use those in production.
- If the seed step fails, check logs for the `db` and `app` services:

```powershell
docker-compose logs db
docker-compose logs app
```

Next recommended steps (to reach industry-level readiness)
- Add request validation (Joi or express-validator) to prevent invalid input.
- Add Jest + Supertest integration tests and a GitHub Actions workflow to run them.
- Add OpenAPI/Swagger and a small Postman collection for demonstrating endpoints.
- Implement auth hardening (refresh tokens, rate-limiting) and add helmet/CORS.

If you want, I can now:
- run a smoke test (install deps and start the app) in this environment and report results, or
- continue to Milestone 2 and add integration tests + CI.

---

If you prefer I can also align the Node model column names to the DB schema or vice-versa — I kept both compatible by using `users` and `subscriptions` tables that match the app code while also providing the richer schema used by your DBMS report.

**Joins & Triggers**
- **Overview**: This project demonstrates several SQL JOIN patterns (INNER, LEFT, RIGHT, NATURAL, emulated FULL OUTER, CROSS) in `src/routes/analytics.routes.js` and a database trigger `after_subscription_insert` created in `db/seed.js` that auto-generates `notifications` rows when a subscription is inserted. These examples are intentionally practical: joins are used for reporting and enriching API results, while triggers show database-side automation that is independent of application code.

- **Why we used each JOIN**:
	- **INNER JOIN**: `subscriptions INNER JOIN users` — used to enrich subscription records with the owner's user information for detailed reports and UI lists (endpoint: `GET /api/analytics/inner`). Use when you only want rows present in both tables.
	- **LEFT JOIN**: `subscriptions LEFT JOIN payment_records` — used to show subscriptions even if they have no payments yet; combined with `SUM(pr.amount_paid)` yields `total_paid` per subscription (endpoint: `GET /api/analytics/left`). Left joins are essential for spotting missing related data (e.g., unpaid subscriptions).
	- **RIGHT JOIN**: used in the analytics examples to show the alternate perspective (payments RIGHT JOIN subscriptions); MySQL supports RIGHT JOIN but it's often clearer to flip the table and use LEFT JOIN. Sample endpoint: `GET /api/analytics/right`.
	- **NATURAL JOIN**: demonstrated as a cautionary example (`NATURAL JOIN categories`) — it implicitly joins on same-named columns and is usually discouraged unless you control column names strictly.
	- **FULL OUTER (emulated)**: implemented with a `UNION` of LEFT and RIGHT join queries to show rows present in either table (useful for reconciliation tasks). Example endpoint: `GET /api/analytics/full`.
	- **CROSS JOIN**: simple cartesian example used for synthetic analytics/demos (e.g., applying a promo code to all categories). Endpoint: `GET /api/analytics/cross`.
	- **Aggregations + JOINs**: examples like `GET /api/analytics/monthly` and `GET /api/analytics/monthly-category` combine JOINs, `CASE`, and `GROUP BY` to compute estimated monthly spend per user or per category.

- **Why we used each TRIGGER**:
	- **`after_subscription_insert`** (defined in `db/seed.js`): an `AFTER INSERT` trigger that inspects the inserted subscription's `amount` and creates a `notifications` row with a tiered message (`HIGH-COST`, `MEDIUM-COST`, `LOW-COST`). Rationale:
		- Ensures notifications are created at the DB-level regardless of application path (prevents misses if some app endpoints forget to create notifications).
		- Demonstrates derived-data automation and immediate, consistent behavior tied to DB state.
		- Lightweight example suitable for teaching triggers without introducing heavy side-effects.

- **Practical benefits in this project**:
	- Reporting: JOINs make analytics endpoints efficient and expressive (e.g., show subscriptions with user info, unpaid subscriptions, monthly spend by category).
	- Data integrity & automation: triggers guarantee certain side-effects (notifications) occur for every insert, which helps in demos of DB-enforced behavior.
	- Teaching DBMS concepts: the codebase provides examples of different join patterns and a trigger to demonstrate when to use each.

- **Limitations & caveats**:
	- Triggers lack knowledge of the HTTP actor by default. The `after_subscription_insert` trigger cannot record which authenticated user (actor) caused the insert. If you want actor-aware DB triggers, the app can set a session variable before running DML: e.g., `SET @actor_id = 42;` then triggers can read `@actor_id` to populate `audit_logs.actor_id`.
	- Overusing triggers for complex business logic can make debugging harder; prefer simple derived-data triggers, or keep policy logic in the app if it needs full context.
	- NATURAL JOINs are brittle and should be used cautiously.

- **Example SQL snippets** (copy/paste into a MySQL client connected to the `invisibill` DB):
	- Join to get subscriptions with user info (INNER JOIN):

```sql
SELECT s.id AS subscription_id, s.name AS subscription_name, s.amount,
			 u.id AS user_id, u.name AS user_name, u.email
FROM subscriptions s
INNER JOIN users u ON s.user_id = u.id
ORDER BY s.id;
```

	- Subscriptions with total paid (LEFT JOIN + GROUP BY):

```sql
SELECT s.id, s.name, s.amount, IFNULL(SUM(pr.amount_paid), 0) AS total_paid
FROM subscriptions s
LEFT JOIN payment_records pr ON pr.subscription_id = s.id
GROUP BY s.id, s.name, s.amount
ORDER BY s.id;
```

	- Emulate FULL OUTER JOIN (users vs subscriptions reconciliation):

```sql
SELECT u.id AS user_id, s.id AS subscription_id, u.name AS user_name, s.name AS subscription_name
FROM users u LEFT JOIN subscriptions s ON u.id = s.user_id
UNION
SELECT u.id AS user_id, s.id AS subscription_id, u.name AS user_name, s.name AS subscription_name
FROM users u RIGHT JOIN subscriptions s ON u.id = s.user_id;
```

	- Trigger example (already created by `db/seed.js`): simplified view of `after_subscription_insert`:

```sql
CREATE TRIGGER after_subscription_insert
AFTER INSERT ON subscriptions
FOR EACH ROW
BEGIN
	IF NEW.amount > 50 THEN
		INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (NEW.user_id, NEW.id, 'Tier 1 Alert', CONCAT('HIGH-COST: ', NEW.name));
	ELSEIF NEW.amount >= 10 AND NEW.amount <= 50 THEN
		INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (NEW.user_id, NEW.id, 'Tier 2 Alert', CONCAT('MEDIUM-COST: ', NEW.name));
	ELSE
		INSERT INTO notifications (user_id, subscription_id, type, message) VALUES (NEW.user_id, NEW.id, 'Tier 3 Alert', CONCAT('LOW-COST: ', NEW.name));
	END IF;
END;
```

- **How to apply or test triggers locally**:
	- The seed script (`db/seed.js`) drops and recreates `after_subscription_insert` during seeding. To apply it, ensure the DB is running and run the seed:

```powershell
docker-compose exec app npm run seed
# or locally: node db/seed.js (when your environment variables point to the DB)
```

	- To test manually, insert a subscription and then check `notifications`:

```sql
INSERT INTO subscriptions (user_id, category_id, name, amount, billing_cycle, next_due_date, status)
VALUES (1, 2, 'Demo Expensive Plan', 99.99, 'Monthly', '2025-12-01', 'Active');

SELECT * FROM notifications WHERE subscription_id = LAST_INSERT_ID();
```

- **If you want more**:
	- I can add DB-level audit triggers (`AFTER UPDATE`, `AFTER DELETE` on `subscriptions`) that write into `audit_logs`. Note: to capture the actor, the app should set `@actor_id` on the session before the DML.
	- I can add a small admin-only API that sets `@actor_id` for the current DB connection before running sensitive operations (demo-only approach) to show actor-aware DB triggers.


