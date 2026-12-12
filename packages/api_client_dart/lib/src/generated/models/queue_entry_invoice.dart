// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_state.dart';

part 'queue_entry_invoice.g.dart';

@JsonSerializable()
class QueueEntryInvoice {
  const QueueEntryInvoice({
    required this.id,
    required this.number,
    required this.state,
  });

  factory QueueEntryInvoice.fromJson(Map<String, Object?> json) =>
      _$QueueEntryInvoiceFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final String? number;
  final InvoiceState state;

  Map<String, Object?> toJson() => _$QueueEntryInvoiceToJson(this);
}
