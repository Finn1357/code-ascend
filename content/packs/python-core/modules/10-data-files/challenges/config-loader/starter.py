# MISSION: CONFIG LOADER
# Settings arrive as JSON text and are laid over DEFAULTS. Three bugs — run the tests.
import json

DEFAULTS = {"volume": 5, "theme": "neon", "plugins": []}


def load_config(text):
    """DEFAULTS overridden by the settings in the JSON text. Broken JSON raises ValueError. DEFAULTS never change."""
    config = DEFAULTS
    try:
        config.update(json.loads(text))
    except json.JSONDecodeError:
        pass
    return config


def add_plugin(config, name):
    """A NEW config with the plugin added once; the given config is not changed."""
    new = dict(config)
    if name not in new["plugins"]:
        new["plugins"].append(name)
    return new
