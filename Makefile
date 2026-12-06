.DEFAULT_GOAL := help
.PHONY: help setup build preview demo cron cron-offline cron-loop check test test-browser pages-project deploy
export CF_SEND_TELEMETRY := false
export WRANGLER_SEND_METRICS := false
PORT ?= 4173
ENVIRONMENT ?= local

help:
	@echo 'make setup         Install pinned dependencies and create missing env files'
	@echo 'make build         Build the Cloudflare static asset bundle'
	@echo 'make preview       Serve the existing bundle with the Cloudflare runtime (PORT=4173)'
	@echo 'make demo          Build the interactive local demo with synthetic history'
	@echo 'make cron          Run live collection and rebuild the bundle'
	@echo 'make cron-offline  Run credential-free fixture collection and rebuild the bundle'
	@echo 'make cron-loop     Run at configured UTC boundaries on a private host'
	@echo 'make check         Run syntax checks and build'
	@echo 'make test          Run runner and application tests'
	@echo 'make test-browser  Run Chrome checks and save screenshots to .local/screenshots'
	@echo 'make pages-project ENVIRONMENT=prod   Create or verify the configured Direct Upload project'
	@echo 'make deploy ENVIRONMENT=prod   Publish the verified static bundle to Cloudflare'

setup:
	node scripts/setup.mjs
	npm ci

build:
	node scripts/assets.mjs $(ENVIRONMENT)
	./node_modules/.bin/cf build
	node scripts/audit.mjs $(ENVIRONMENT)

preview:
	CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT=true ./node_modules/.bin/vite preview --host 127.0.0.1 --port $(PORT) --strictPort

cron:
	node runner/cli.mjs live $(ENVIRONMENT)

demo: cron-offline

cron-offline:
	node runner/cli.mjs fixture local

cron-loop:
	node runner/cli.mjs schedule $(ENVIRONMENT)

check:
	node scripts/check.mjs
	$(MAKE) build

test:
	node --test test/*.test.mjs

test-browser:
	RACE_SCREENSHOTS=$${RACE_SCREENSHOTS:-1} node --test test/browser.smoke.mjs

pages-project:
	node scripts/deploy.mjs $(ENVIRONMENT) provision

deploy:
	node scripts/deploy.mjs $(ENVIRONMENT)
