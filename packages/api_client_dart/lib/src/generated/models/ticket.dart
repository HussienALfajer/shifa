// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'opt_in_invite.dart';
import 'queue_ticket_width.dart';

part 'ticket.g.dart';

@JsonSerializable()
class Ticket {
  const Ticket({
    required this.ahead,
    required this.branchName,
    required this.clinicName,
    required this.copy,
    required this.expectedAt,
    required this.label,
    required this.optIn,
    required this.printedAt,
    required this.provisional,
    required this.ticketNumber,
    required this.url,
    required this.width,
  });

  factory Ticket.fromJson(Map<String, Object?> json) => _$TicketFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  final String branchName;
  final String clinicName;
  final bool copy;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  final String label;
  @JsonKey(includeIfNull: true)
  final OptInInvite? optIn;
  final DateTime printedAt;
  final bool provisional;
  final int ticketNumber;
  final String url;
  final QueueTicketWidth width;

  Map<String, Object?> toJson() => _$TicketToJson(this);
}
