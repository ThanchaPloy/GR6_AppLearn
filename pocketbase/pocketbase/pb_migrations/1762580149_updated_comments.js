/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("hk7arpsk04o3xqq")

  // add
  collection.schema.addField(new SchemaField({
    "system": false,
    "id": "hnljvngi",
    "name": "assignment_id",
    "type": "text",
    "required": false,
    "presentable": false,
    "unique": false,
    "options": {
      "min": null,
      "max": null,
      "pattern": ""
    }
  }))

  // add
  collection.schema.addField(new SchemaField({
    "system": false,
    "id": "duvpba9d",
    "name": "author_id",
    "type": "text",
    "required": false,
    "presentable": false,
    "unique": false,
    "options": {
      "min": null,
      "max": null,
      "pattern": ""
    }
  }))

  // add
  collection.schema.addField(new SchemaField({
    "system": false,
    "id": "ofglgoaz",
    "name": "author_name",
    "type": "text",
    "required": false,
    "presentable": false,
    "unique": false,
    "options": {
      "min": null,
      "max": null,
      "pattern": ""
    }
  }))

  return dao.saveCollection(collection)
}, (db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("hk7arpsk04o3xqq")

  // remove
  collection.schema.removeField("hnljvngi")

  // remove
  collection.schema.removeField("duvpba9d")

  // remove
  collection.schema.removeField("ofglgoaz")

  return dao.saveCollection(collection)
})
