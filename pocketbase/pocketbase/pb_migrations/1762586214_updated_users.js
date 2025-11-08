/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("gkmaf7pl648i7go")

  // add
  collection.schema.addField(new SchemaField({
    "system": false,
    "id": "9vmfj2eb",
    "name": "coins",
    "type": "number",
    "required": false,
    "presentable": false,
    "unique": false,
    "options": {
      "min": 0,
      "max": null,
      "noDecimal": false
    }
  }))

  return dao.saveCollection(collection)
}, (db) => {
  const dao = new Dao(db)
  const collection = dao.findCollectionByNameOrId("gkmaf7pl648i7go")

  // remove
  collection.schema.removeField("9vmfj2eb")

  return dao.saveCollection(collection)
})
