import { client } from './client'
import type { CountryData } from '@/data/countries'

type CountryCode = { code: string }

export async function getAllCountries() {
  return client.fetch(`
    *[_type == "country"] | order(name asc) {
      code,
      name,
      status,
      featuredImage
    }
  `)
}

export async function getCountryByCode(code: string) {
  return client.fetch<CountryData | null>(
    `
    *[_type == "country" && lower(code) == lower($code)][0] {
      code,
      name,
      tagline,
      status,
      trip {
        date,
        duration,
        highlights,
        "content": content[] {
          _type == 'textBlock' => {
            "type": "text",
            text
          },
          _type == 'imageBlock' => {
            "type": "image",
            "url": image.asset->url,
            "_rawImage": image,
            caption,
            alt
          }
        }
      },
      "gallery": gallery[] {
        "url": image.asset->url,
        "_rawImage": image,
        caption,
        alt,
        "metadata": image.asset->metadata
      },
      featuredImage
    }
  `,
    { code }
  )
}

export async function getCountriesByStatus(status: 'lived' | 'visited') {
  return client.fetch<Array<CountryCode & { name: string }>>(
    `
    *[_type == "country" && status == $status] {
      code,
      name
    }
  `,
    { status }
  )
}

export async function getAllCountryCodes() {
  const countries = await client.fetch<CountryCode[]>(`
    *[_type == "country"] {
      code
    }
  `)
  return countries.map((c) => c.code.toLowerCase())
}

export async function countryExists(code: string): Promise<boolean> {
  const result = await client.fetch<number>(
    `
    count(*[_type == "country" && lower(code) == lower($code)])
  `,
    { code }
  )
  return result > 0
}