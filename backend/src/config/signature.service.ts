import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import signed from 'signed';

@Injectable()
export class SignatureService {
  private signature: ReturnType<typeof signed>;

  constructor(private configService: ConfigService) {
    const secret = this.configService.getOrThrow('SIGNATURE_KEY');
    if (!secret) {
      throw new NotFoundException('Signature key is not found');
    }
    this.signature = signed({ secret });
  }

  getSignature() {
    return this.signature;
  }
}
