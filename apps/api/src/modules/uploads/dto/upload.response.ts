// Nest
import { ApiProperty } from '@nestjs/swagger';

/** What an accepted upload answers, and all it answers: where the file now lives. */
export class UploadResponse {
  @ApiProperty({
    description: 'The public https address of the stored image, ready for logoUrl or a banner',
    example: 'https://imagens.example.com/imagens/0b9f4c1e-6f0e-4f0b-9a57-3b1f4a1d2c3e.png',
  })
  url!: string;

  static from(url: string): UploadResponse {
    const response = new UploadResponse();
    response.url = url;
    return response;
  }
}
