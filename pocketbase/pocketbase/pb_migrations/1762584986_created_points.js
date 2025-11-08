/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const collection = new Collection({
    "id": "iznaiv3ga31c7cs",
    "created": "2025-11-08 06:56:26.158Z",
    "updated": "2025-11-08 06:56:26.158Z",
    "name": "points",
    "type": "base",
    "system": false,
    "schema": [
      {
        "system": false,
        "id": "ryod2qsh",
        "name": "student",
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
            "email",
            "firstName",
            "lastName"
          ]
        }
      },
      {
        "system": false,
        "id": "fah4dmxp",
        "name": "assignment",
        "type": "relation",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {
          "collectionId": "cjoshubupkrlq9p",
          "cascadeDelete": false,
          "minSelect": null,
          "maxSelect": 1,
          "displayFields": [
            "title"
          ]
        }
      },
      {
        "system": false,
        "id": "hlln2ip4",
        "name": "quiz",
        "type": "relation",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {
          "collectionId": "rgfb9ms7pvyhi0m",
          "cascadeDelete": false,
          "minSelect": null,
          "maxSelect": 1,
          "displayFields": [
            "title"
          ]
        }
      },
      {
        "system": false,
        "id": "sqbcmkt6",
        "name": "class",
        "type": "relation",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "collectionId": "v8fore2yk43dld7",
          "cascadeDelete": false,
          "minSelect": null,
          "maxSelect": 1,
          "displayFields": [
            "name",
            "code"
          ]
        }
      },
      {
        "system": false,
        "id": "bipm8nis",
        "name": "points",
        "type": "number",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "min": 0,
          "max": null,
          "noDecimal": false
        }
      },
      {
        "system": false,
        "id": "dqvd3z9u",
        "name": "max_points",
        "type": "number",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "min": 1,
          "max": null,
          "noDecimal": false
        }
      },
      {
        "system": false,
        "id": "i2pcowsw",
        "name": "percentage",
        "type": "number",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {
          "min": 0,
          "max": 100,
          "noDecimal": false
        }
      },
      {
        "system": false,
        "id": "p9zjqatf",
        "name": "source_type",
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
            "penalty",
            "manual"
          ]
        }
      },
      {
        "system": false,
        "id": "xre66vbo",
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
        "id": "zvht9cev",
        "name": "earned_date",
        "type": "date",
        "required": true,
        "presentable": false,
        "unique": false,
        "options": {
          "min": "",
          "max": ""
        }
      },
      {
        "system": false,
        "id": "7i8kf7wu",
        "name": "is_bonus",
        "type": "bool",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {}
      },
      {
        "system": false,
        "id": "21p3zxq4",
        "name": "is_penalty",
        "type": "bool",
        "required": false,
        "presentable": false,
        "unique": false,
        "options": {}
      }
    ],
    "indexes": [
      "CREATE INDEX `idx_points_student` ON `points` (`student`)",
      "CREATE INDEX `idx_points_class` ON `points` (`class`)",
      "CREATE INDEX `idx_points_earned_date` ON `points` (`earned_date`)"
    ],
    "listRule": "@request.auth.id != \"\" && (student = @request.auth.id || @request.auth.role = \"teacher\" || @request.auth.role = \"admin\")",
    "viewRule": "@request.auth.id != \"\" && (student = @request.auth.id || @request.auth.role = \"teacher\" || @request.auth.role = \"admin\")",
    "createRule": "@request.auth.role = \"teacher\" || @request.auth.role = \"admin\"",
    "updateRule": "@request.auth.role = \"teacher\" || @request.auth.role = \"admin\"",
    "deleteRule": "@request.auth.role = \"admin\"",
    "options": {}
  });

  return Dao(db).saveCollection(collection);
}, (db) => {
  const dao = new Dao(db);
  const collection = dao.findCollectionByNameOrId("iznaiv3ga31c7cs");

  return dao.deleteCollection(collection);
})
