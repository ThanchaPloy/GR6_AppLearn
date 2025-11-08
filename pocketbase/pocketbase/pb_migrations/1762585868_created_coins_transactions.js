/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const collection = new Collection({
    "id": "ua8y988slo7wphy",
    "created": "2025-11-08 07:11:08.060Z",
    "updated": "2025-11-08 07:11:08.060Z",
    "name": "coins_transactions",
    "type": "base",
    "system": false,
    "schema": [
      {
        "system": false,
        "id": "uxm9sgyc",
        "name": "user",
        "type": "relation",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "collectionId": "gkmaf7pl648i7go",
          "cascadeDelete": false,
          "minSelect": null,
          "maxSelect": 1,
          "displayFields": [
            "email"
          ]
        }
      },
      {
        "system": false,
        "id": "xxlecqro",
        "name": "amount",
        "type": "number",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "min": null,
          "max": null,
          "noDecimal": false
        }
      },
      {
        "system": false,
        "id": "ci6viodo",
        "name": "type",
        "type": "select",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "maxSelect": 1,
          "values": [
            "earn",
            "spend",
            "bonus",
            "penalty",
            "transfer"
          ]
        }
      },
      {
        "system": false,
        "id": "jsyaoqtw",
        "name": "source",
        "type": "select",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "maxSelect": 1,
          "values": [
            "assignment",
            "quiz",
            "participation",
            "bonus",
            "store_purchase",
            "admin_adjustment"
          ]
        }
      },
      {
        "system": false,
        "id": "6xs1etem",
        "name": "description",
        "type": "text",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {
          "min": null,
          "max": 500,
          "pattern": ""
        }
      },
      {
        "system": false,
        "id": "tnui3imi",
        "name": "reference_id",
        "type": "text",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {
          "min": null,
          "max": 100,
          "pattern": ""
        }
      }
    ],
    "indexes": [],
    "listRule": "@request.auth.id != \"\" && (user = @request.auth.id || @request.auth.role = \"teacher\" || @request.auth.role = \"admin\")",
    "viewRule": "@request.auth.id != \"\" && (user = @request.auth.id || @request.auth.role = \"teacher\" || @request.auth.role = \"admin\")",
    "createRule": "@request.auth.role = \"teacher\" || @request.auth.role = \"admin\"",
    "updateRule": "@request.auth.role = \"admin\"",
    "deleteRule": "@request.auth.role = \"admin\"",
    "options": {}
  });

  return Dao(db).saveCollection(collection);
}, (db) => {
  const dao = new Dao(db);
  const collection = dao.findCollectionByNameOrId("ua8y988slo7wphy");

  return dao.deleteCollection(collection);
})
