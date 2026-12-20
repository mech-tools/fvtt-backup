const CHARBON_VALUES = Object.freeze({
  zero: {
    id: "zero",
    label: "0",
  },
  d4: {
    id: "d4",
    label: "d4",
  },
  d6: {
    id: "d6",
    label: "d6",
  },
  d8: {
    id: "d8",
    label: "d8",
  },
})

const MATERIAUX_VALUES = Object.freeze({
  zero: {
    id: "zero",
    label: "0",
  },
  d4: {
    id: "d4",
    label: "d4",
  },
  d6: {
    id: "d6",
    label: "d6",
  },
})

export default class SecretsSuivi extends foundry.abstract.DataModel {
  static defineSchema() {
    const fields = foundry.data.fields
    const schema = {}

    schema.seayou = new fields.SchemaField({
      solidite: new fields.SchemaField({
        max: new fields.NumberField({ required: true, nullable: false, initial: 9 }),
        current: new fields.NumberField({ required: true, nullable: false, initial: 0 }),
      }),
      charbon: new fields.StringField({ required: true, nullable: false, choices: CHARBON_VALUES, initial: "d8" }),
      materiaux: new fields.StringField({ required: true, nullable: false, choices: MATERIAUX_VALUES, initial: "d6" }),
    })

    schema.porte = new fields.SchemaField({
      max: new fields.NumberField({ required: true, nullable: false, initial: 10 }),
      current: new fields.NumberField({ required: true, nullable: false, initial: 0 }),
    })

    return schema
  }
}
