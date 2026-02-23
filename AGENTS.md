# ACCULI

Acculi is a Firefox first (and Chrome second) extension that does the following:

- Modifies ONLY the HTML/CSS of the lichess.org domain.
- Looks for usernames (`data-href="/@/<username>"`)
- For usernames found, using the Lichess API, finds their performance for Correspondence games.
- Adds the following information to the user's popup:
  - Total games
  - Victories
  - Draws
  - Losses
  - A guesstimation if the user is a cheater in Correspondence, based on win/loss ratio.

the application uses available resources from lichess.org like icons, css colours, etc.

## API calls

The endpoint does not require authentication.

```javascript
fetch('https://lichess.org/api/user/{username}/perf/correspondence')
```

Response schema:

```json
{
  "type": "object",
  "properties": {
    "user": {
      "type": "object",
      "properties": {
        "name": {
          "type": "string"
        }
      },
      "required": [
        "name"
      ]
    },
    "perf": {
      "type": "object",
      "properties": {
        "glicko": {
          "type": "object",
          "properties": {
            "rating": {
              "type": "number"
            },
            "deviation": {
              "type": "number"
            },
            "provisional": {
              "type": "boolean"
            }
          }
        },
        "nb": {
          "type": "integer"
        },
        "progress": {
          "type": "integer"
        }
      }
    },
    "rank": {
      "type": [
        "integer",
        "null"
      ]
    },
    "percentile": {
      "type": "number"
    },
    "stat": {
      "type": "object",
      "properties": {
        "highest": {
          "type": "object",
          "properties": {
            "int": {
              "type": "integer"
            },
            "at": {
              "type": "string",
              "format": "date-time"
            },
            "gameId": {
              "type": "string"
            }
          },
          "required": [
            "int",
            "at",
            "gameId"
          ]
        },
        "lowest": {
          "type": "object",
          "properties": {
            "int": {
              "type": "integer"
            },
            "at": {
              "type": "string",
              "format": "date-time"
            },
            "gameId": {
              "type": "string"
            }
          },
          "required": [
            "int",
            "at",
            "gameId"
          ]
        },
        "bestWins": {
          "type": "object",
          "properties": {
            "results": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "opRating": {
                    "type": "integer"
                  },
                  "opId": {
                    "type": "object",
                    "properties": {
                      "id": {
                        "type": "string"
                      },
                      "name": {
                        "type": "string"
                      },
                      "flair": {
                        "type": "string",
                        "description": "See [available flair list and images](https://github.com/lichess-org/lila/tree/master/public/flair)"
                      },
                      "title": {
                        "type": "string",
                        "enum": [
                          "GM",
                          "WGM",
                          "IM",
                          "WIM",
                          "FM",
                          "WFM",
                          "NM",
                          "CM",
                          "WCM",
                          "WNM",
                          "LM",
                          "BOT"
                        ],
                        "description": "only appears if the user is a titled player or a bot user"
                      },
                      "patron": {
                        "type": "boolean",
                        "deprecated": true,
                        "description": "Use patronColor value instead to determine if player is a patron.\n"
                      },
                      "patronColor": {
                        "type": "integer",
                        "description": "Players can choose a color for their Patron wings.\nSee [here for the color mappings](https://github.com/lichess-org/lila/blob/master/ui/lib/css/abstract/_patron-colors.scss).\n\nThe presence of this field indicates the player is an active Patron.\n",
                        "minimum": 1,
                        "maximum": 10
                      }
                    },
                    "required": [
                      "id",
                      "name"
                    ]
                  },
                  "at": {
                    "type": "string",
                    "format": "date-time"
                  },
                  "gameId": {
                    "type": "string"
                  }
                },
                "required": [
                  "opRating",
                  "opId",
                  "at",
                  "gameId"
                ]
              }
            }
          },
          "required": [
            "results"
          ]
        },
        "worstLosses": {
          "type": "object",
          "properties": {
            "results": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "opRating": {
                    "type": "integer"
                  },
                  "opId": {
                    "type": "object",
                    "properties": {
                      "id": {
                        "type": "string"
                      },
                      "name": {
                        "type": "string"
                      },
                      "flair": {
                        "type": "string",
                        "description": "See [available flair list and images](https://github.com/lichess-org/lila/tree/master/public/flair)"
                      },
                      "title": {
                        "type": "string",
                        "enum": [
                          "GM",
                          "WGM",
                          "IM",
                          "WIM",
                          "FM",
                          "WFM",
                          "NM",
                          "CM",
                          "WCM",
                          "WNM",
                          "LM",
                          "BOT"
                        ],
                        "description": "only appears if the user is a titled player or a bot user"
                      },
                      "patron": {
                        "type": "boolean",
                        "deprecated": true,
                        "description": "Use patronColor value instead to determine if player is a patron.\n"
                      },
                      "patronColor": {
                        "type": "integer",
                        "description": "Players can choose a color for their Patron wings.\nSee [here for the color mappings](https://github.com/lichess-org/lila/blob/master/ui/lib/css/abstract/_patron-colors.scss).\n\nThe presence of this field indicates the player is an active Patron.\n",
                        "minimum": 1,
                        "maximum": 10
                      }
                    },
                    "required": [
                      "id",
                      "name"
                    ]
                  },
                  "at": {
                    "type": "string",
                    "format": "date-time"
                  },
                  "gameId": {
                    "type": "string"
                  }
                },
                "required": [
                  "opRating",
                  "opId",
                  "at",
                  "gameId"
                ]
              }
            }
          },
          "required": [
            "results"
          ]
        },
        "count": {
          "type": "object",
          "properties": {
            "all": {
              "type": "integer"
            },
            "rated": {
              "type": "integer"
            },
            "win": {
              "type": "integer"
            },
            "loss": {
              "type": "integer"
            },
            "draw": {
              "type": "integer"
            },
            "tour": {
              "type": "integer"
            },
            "berserk": {
              "type": "integer"
            },
            "opAvg": {
              "type": "number"
            },
            "seconds": {
              "type": "integer"
            },
            "disconnects": {
              "type": "integer"
            }
          },
          "required": [
            "all",
            "rated",
            "win",
            "loss",
            "draw",
            "tour",
            "berserk",
            "opAvg",
            "seconds",
            "disconnects"
          ]
        },
        "resultStreak": {
          "type": "object",
          "properties": {
            "win": {
              "type": "object",
              "properties": {
                "cur": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    },
                    "from": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    },
                    "to": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    }
                  },
                  "required": [
                    "v"
                  ]
                },
                "max": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    },
                    "from": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    },
                    "to": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    }
                  },
                  "required": [
                    "v"
                  ]
                }
              },
              "required": [
                "cur",
                "max"
              ]
            },
            "loss": {
              "type": "object",
              "properties": {
                "cur": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    },
                    "from": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    },
                    "to": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    }
                  },
                  "required": [
                    "v"
                  ]
                },
                "max": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    },
                    "from": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    },
                    "to": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    }
                  },
                  "required": [
                    "v"
                  ]
                }
              },
              "required": [
                "cur",
                "max"
              ]
            }
          },
          "required": [
            "win",
            "loss"
          ]
        },
        "playStreak": {
          "type": "object",
          "properties": {
            "nb": {
              "type": "object",
              "properties": {
                "cur": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    }
                  },
                  "required": [
                    "v"
                  ]
                },
                "max": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    },
                    "from": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    },
                    "to": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    }
                  },
                  "required": [
                    "v"
                  ]
                }
              },
              "required": [
                "cur",
                "max"
              ]
            },
            "time": {
              "type": "object",
              "properties": {
                "cur": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    }
                  },
                  "required": [
                    "v"
                  ]
                },
                "max": {
                  "type": "object",
                  "properties": {
                    "v": {
                      "type": "integer"
                    },
                    "from": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    },
                    "to": {
                      "type": "object",
                      "properties": {
                        "at": {
                          "type": "string",
                          "format": "date-time"
                        },
                        "gameId": {
                          "type": "string"
                        }
                      },
                      "required": [
                        "at",
                        "gameId"
                      ]
                    }
                  },
                  "required": [
                    "v"
                  ]
                }
              },
              "required": [
                "cur",
                "max"
              ]
            },
            "lastDate": {
              "type": "string",
              "format": "date-time"
            }
          },
          "required": [
            "nb",
            "time"
          ]
        }
      },
      "required": [
        "bestWins",
        "worstLosses",
        "count",
        "resultStreak",
        "playStreak"
      ]
    }
  },
  "required": [
    "user",
    "perf",
    "rank",
    "percentile",
    "stat"
  ]
}
```
