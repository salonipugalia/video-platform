import { Injectable, OnModuleInit } from '@nestjs/common';
import { Kafka } from 'kafkajs';
import { EventPublisher } from '../../common/events/event-publisher.interface';

@Injectable()
export class KafkaProducer implements EventPublisher, OnModuleInit {
  private kafka = new Kafka({
    brokers: ['localhost:9092'],
  });

  private producer = this.kafka.producer();

  async onModuleInit() {
    await this.producer.connect();
  }

  async publish(topic: string, message: any): Promise<void> {
    await this.producer.send({
      topic,
      messages: [
        {
          value: JSON.stringify(message),
        },
      ],
    });
  }
}